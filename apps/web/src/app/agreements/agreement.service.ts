import { Injectable, computed, inject, signal } from '@angular/core';
import { detailOf } from '../api-error';
import {
  AdvanceCreate,
  AdvanceRead,
  AgreementCreate,
  AgreementRead,
  Api,
  ExpenseRead,
  PersonBalance,
  AdvanceUpdate,
  AgreementUpdate,
  archiveAdvance,
  archiveAgreement,
  createAdvance,
  createAgreement,
  deleteAdvance,
  deleteAgreement,
  listAdvances,
  listAgreements,
  listBalances,
  listCategories,
  listExpenses,
  restoreAdvance,
  restoreAgreement,
  updateAdvance,
  updateAgreement,
} from '@setout/api-client';
import { PICKER_PAGE_SIZE, PAGE_SIZE, SCROLL_PAGE_SIZE, offsetOf } from '../ui/paging';
import { LoadTracker } from '../ui/request-status';

@Injectable({
  providedIn: 'root',
})
export class AgreementService {
  private readonly api = inject(Api);

  private readonly agreementState = signal<AgreementRead[]>([]);
  private readonly advanceState = signal<AdvanceRead[]>([]);
  private readonly balanceState = signal<PersonBalance[]>([]);
  private readonly expenseState = signal<Record<string, ExpenseRead[]>>({});
  private readonly categoryNameState = signal<ReadonlyMap<string, string>>(new Map());
  private readonly paidCountState = signal<Record<string, number>>({});
  private readonly agreementTotalState = signal(0);
  private readonly advanceTotalState = signal(0);
  private readonly balanceTotalState = signal(0);
  private readonly balancePageState = signal(1);
  private readonly loadedProjectId = signal('');
  private readonly includeArchivedState = signal(false);

  private advanceArchived = false;
  private loadingMore = false;
  private agreementExpensesLoaded = false;
  private agreementRevision = 0;

  private readonly tracker = new LoadTracker();
  private readonly balanceTracker = new LoadTracker();

  readonly agreements = this.agreementState.asReadonly();
  readonly status = this.tracker.status;
  readonly balancesStatus = this.balanceTracker.status;
  readonly advances = this.advanceState.asReadonly();
  readonly balances = this.balanceState.asReadonly();
  readonly balancesTotal = this.balanceTotalState.asReadonly();
  readonly agreementExpenses = this.expenseState.asReadonly();
  readonly categoryNames = this.categoryNameState.asReadonly();
  /** How many expenses each person on the current balances page paid, by person id. */
  readonly paidCounts = this.paidCountState.asReadonly();
  readonly agreementTotal = this.agreementTotalState.asReadonly();
  readonly advanceTotal = this.advanceTotalState.asReadonly();
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** State is cached per project and cleared when a different project is requested. */
  private resetForProject(projectId: string): void {
    if (this.loadedProjectId() === projectId) {
      return;
    }
    this.loadedProjectId.set(projectId);
    this.tracker.reset();
    this.balanceTracker.reset();
    this.includeArchivedState.set(false);
    this.advanceArchived = false;
    this.agreementExpensesLoaded = false;
    this.agreementRevision++;
    this.agreementState.set([]);
    this.advanceState.set([]);
    this.balanceState.set([]);
    this.expenseState.set({});
    this.categoryNameState.set(new Map());
    this.paidCountState.set({});
    this.agreementTotalState.set(0);
    this.advanceTotalState.set(0);
    this.balanceTotalState.set(0);
    this.balancePageState.set(1);
  }

  readonly hasMore = computed(() => this.agreementState().length < this.agreementTotalState());

  readonly agreedTotal = computed(() =>
    this.agreementState().reduce((total, row) => total + row.agreed_amount, 0),
  );
  readonly balanceTotal = computed(() =>
    this.agreementState().reduce((total, row) => total + row.balance_amount, 0),
  );

  async load(projectId: string, quiet = false): Promise<void> {
    this.resetForProject(projectId);
    const revision = ++this.agreementRevision;
    const requestId = this.tracker.start(quiet);
    this.error.set(null);
    try {
      const page = await this.api.invoke(listAgreements, {
        project_id: projectId,
        include_archived: this.includeArchivedState(),
        limit: SCROLL_PAGE_SIZE,
        offset: 0,
      });
      if (revision !== this.agreementRevision || !this.tracker.settle(requestId, 'ready')) return;
      this.agreementState.set(page.items);
      this.agreementTotalState.set(page.total);
    } catch {
      if (revision !== this.agreementRevision || !this.tracker.settle(requestId, 'error')) return;
      this.error.set('Could not load the agreements.');
    }
  }

  async loadMore(projectId: string): Promise<void> {
    this.resetForProject(projectId);
    if (this.loadingMore || !this.hasMore()) {
      return;
    }
    this.loadingMore = true;
    const revision = this.agreementRevision;
    try {
      const page = await this.api.invoke(listAgreements, {
        project_id: projectId,
        include_archived: this.includeArchivedState(),
        limit: SCROLL_PAGE_SIZE,
        offset: this.agreementState().length,
      });
      if (revision !== this.agreementRevision) return;
      this.agreementState.update((rows) => [...rows, ...page.items]);
      this.agreementTotalState.set(page.total);
      if (!this.agreementExpensesLoaded) {
        await this.loadAgreementExpenses(projectId);
      }
    } finally {
      this.loadingMore = false;
    }
  }

  async loadAgreementExpenses(projectId: string): Promise<void> {
    this.resetForProject(projectId);
    const byAgreement: Record<string, ExpenseRead[]> = {};
    try {
      for (let offset = 0; ;) {
        const page = await this.api.invoke(listExpenses, {
          project_id: projectId,
          agreement_only: true,
          limit: PICKER_PAGE_SIZE,
          offset,
        });
        for (const row of page.items) {
          if (row.agreement_id) {
            (byAgreement[row.agreement_id] ??= []).push(row);
          }
        }
        offset += page.items.length;
        if (page.items.length === 0 || offset >= page.total) {
          break;
        }
      }
      this.agreementExpensesLoaded = true;
    } catch {
      this.error.set('Could not load agreement expenses.');
    }
    this.expenseState.set(byAgreement);
  }

  async loadAll(projectId: string, includeArchived = false): Promise<void> {
    this.resetForProject(projectId);
    this.includeArchivedState.set(includeArchived);
    await this.load(projectId);
    await Promise.all([this.loadAgreementExpenses(projectId), this.loadCategoryNames(projectId)]);
  }

  /** Names for the categories agreement payments are filed under. */
  async loadCategoryNames(projectId: string): Promise<void> {
    try {
      const rows = await this.api.invoke(listCategories, {
        project_id: projectId,
        include_archived: true,
      });
      if (this.loadedProjectId() !== projectId) return;
      this.categoryNameState.set(new Map(rows.map((row) => [row.id, row.name])));
    } catch {
      this.categoryNameState.set(new Map());
    }
  }

  /** Counts each person's expenses with one single-row request per person. */
  async loadPaidCounts(projectId: string, personIds: string[]): Promise<void> {
    const counts = await Promise.all(
      personIds.map(async (personId) => {
        try {
          const page = await this.api.invoke(listExpenses, {
            project_id: projectId,
            paid_by_id: personId,
            limit: 1,
            offset: 0,
          });
          return [personId, page.total] as const;
        } catch {
          return null;
        }
      }),
    );
    if (this.loadedProjectId() !== projectId) return;
    this.paidCountState.set(Object.fromEntries(counts.filter((entry) => entry !== null)));
  }

  /** Loads every advance so each one can sit on its person's balance card. */
  async loadAdvances(projectId: string, includeArchived?: boolean): Promise<void> {
    this.resetForProject(projectId);
    this.advanceArchived = includeArchived ?? this.advanceArchived;
    const rows: AdvanceRead[] = [];
    try {
      for (let offset = 0; ;) {
        const page = await this.api.invoke(listAdvances, {
          project_id: projectId,
          include_archived: this.advanceArchived,
          limit: PICKER_PAGE_SIZE,
          offset,
        });
        rows.push(...page.items);
        offset += page.items.length;
        if (page.items.length === 0 || offset >= page.total) {
          this.advanceTotalState.set(page.total);
          break;
        }
      }
      this.advanceState.set(rows);
    } catch {
      this.advanceState.set([]);
    }
  }

  async loadBalances(projectId: string, page = 1, quiet = false): Promise<void> {
    this.resetForProject(projectId);
    const requestId = this.balanceTracker.start(quiet);
    this.error.set(null);
    try {
      const body = await this.api.invoke(listBalances, {
        project_id: projectId,
        limit: PAGE_SIZE,
        offset: offsetOf(page),
      });
      if (!this.balanceTracker.settle(requestId, 'ready')) return;
      this.balanceState.set(body.items);
      this.balanceTotalState.set(body.total);
      this.balancePageState.set(page);
      void this.loadPaidCounts(
        projectId,
        body.items.map((row) => row.person_id),
      );
    } catch {
      if (!this.balanceTracker.settle(requestId, 'error')) return;
      this.balanceState.set([]);
      this.balanceTotalState.set(0);
    }
  }

  async create(projectId: string, body: AgreementCreate): Promise<AgreementRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const created = await this.api.invoke(createAgreement, { project_id: projectId, body });
      this.agreementState.update((rows) => [created, ...rows]);
      this.agreementTotalState.update((total) => total + 1);
      return created;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the agreement.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async edit(agreementId: string, body: AgreementUpdate): Promise<AgreementRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const changed = await this.api.invoke(updateAgreement, {
        agreement_id: agreementId,
        body,
      });
      this.agreementState.update((rows) =>
        rows.map((row) => (row.id === agreementId ? changed : row)),
      );
      return changed;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not update the agreement.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async archive(agreementId: string): Promise<void> {
    await this.api.invoke(archiveAgreement, { agreement_id: agreementId });
    if (this.includeArchivedState()) {
      await this.load(this.loadedProjectId(), true);
      return;
    }
    this.agreementState.update((rows) => rows.filter((row) => row.id !== agreementId));
    this.agreementTotalState.update((total) => Math.max(0, total - 1));
  }

  async restore(agreementId: string): Promise<AgreementRead | null> {
    this.error.set(null);
    try {
      const restored = await this.api.invoke(restoreAgreement, { agreement_id: agreementId });
      this.agreementState.update((rows) =>
        rows.map((row) => (row.id === agreementId ? restored : row)),
      );
      return restored;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not restore that agreement.');
      return null;
    }
  }

  async delete(agreementId: string): Promise<void> {
    await this.api.invoke(deleteAgreement, { agreement_id: agreementId });
    if (this.includeArchivedState()) {
      await this.load(this.loadedProjectId(), true);
      return;
    }
    this.agreementState.update((rows) => rows.filter((row) => row.id !== agreementId));
    this.agreementTotalState.update((total) => Math.max(0, total - 1));
  }

  async createAdvance(projectId: string, body: AdvanceCreate): Promise<AdvanceRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const created = await this.api.invoke(createAdvance, { project_id: projectId, body });
      await this.loadAdvances(projectId);
      await this.loadBalances(projectId, this.balancePageState(), true);
      return created;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the advance.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async editAdvance(
    projectId: string,
    advanceId: string,
    body: AdvanceUpdate,
  ): Promise<AdvanceRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const changed = await this.api.invoke(updateAdvance, { advance_id: advanceId, body });
      await this.loadAdvances(projectId);
      await this.loadBalances(projectId, this.balancePageState(), true);
      return changed;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not update the advance.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async archiveAdvance(projectId: string, advanceId: string): Promise<void> {
    await this.api.invoke(archiveAdvance, { advance_id: advanceId });
    await this.loadAdvances(projectId);
    await this.loadBalances(projectId, this.balancePageState(), true);
  }

  async restoreAdvance(projectId: string, advanceId: string): Promise<AdvanceRead | null> {
    this.error.set(null);
    try {
      const restored = await this.api.invoke(restoreAdvance, { advance_id: advanceId });
      await this.loadAdvances(projectId);
      await this.loadBalances(projectId, this.balancePageState(), true);
      return restored;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not restore that advance.');
      return null;
    }
  }

  async deleteAdvance(projectId: string, advanceId: string): Promise<void> {
    await this.api.invoke(deleteAdvance, { advance_id: advanceId });
    await this.loadAdvances(projectId);
    await this.loadBalances(projectId, this.balancePageState(), true);
  }
}
