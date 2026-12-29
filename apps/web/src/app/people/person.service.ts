import { Injectable, inject, signal } from '@angular/core';
import {
  AdvanceRead,
  Api,
  PersonBalance,
  PersonCreate,
  PersonRead,
  PersonExpenseSummary,
  PersonUpdate,
  archivePerson,
  createPerson,
  deletePerson,
  getPerson,
  getPersonExpenseSummary,
  ProjectRead,
  listAdvances,
  listBalances,
  listPeople,
  restorePerson,
  updatePerson,
} from '@setout/api-client';
import { CountsService } from '../counts.service';
import { ChoiceStore } from '../ui/choice-store';
import { LoadTracker } from '../ui/request-status';
import { PAGE_SIZE, PICKER_PAGE_SIZE, offsetOf } from '../ui/paging';
import { detailOf } from '../api-error';
import {
  type RecordExpense,
  activeProjects,
  allPages,
  recordExpenses,
} from '../vendors/record-expenses';

export type PersonProjectBalance = PersonBalance & { project_name: string };

export type PersonAdvance = AdvanceRead & {
  project_name: string;
  currency_code: string;
  currency_exponent: number;
};

export interface PersonActivity {
  balances: PersonProjectBalance[] | null;
  expenses: RecordExpense[] | null;
  advances: PersonAdvance[] | null;
}

@Injectable({
  providedIn: 'root',
})
export class PersonService {
  private readonly api = inject(Api);
  private readonly counts = inject(CountsService);

  private readonly peopleState = signal<PersonRead[]>([]);
  private readonly totalState = signal(0);
  private readonly pageState = signal(1);
  private readonly searchState = signal('');
  private readonly archivedState = signal(false);
  private readonly choiceStore = new ChoiceStore<PersonRead>((params) =>
    this.api.invoke(listPeople, params),
  );

  private readonly tracker = new LoadTracker();

  readonly people = this.peopleState.asReadonly();
  readonly total = this.totalState.asReadonly();
  readonly status = this.tracker.status;
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly page = this.pageState.asReadonly();
  readonly choices = this.choiceStore.items;
  readonly choicesTotal = this.choiceStore.total;
  readonly choicesHasMore = this.choiceStore.hasMore;
  readonly choicesLoading = this.choiceStore.loading;

  async load(search?: string, includeArchived = false): Promise<void> {
    this.searchState.set(search ?? '');
    this.archivedState.set(includeArchived);
    await this.goTo(1);
  }

  async loadChoices(search = ''): Promise<void> {
    await this.choiceStore.load(search);
  }

  async loadMoreChoices(): Promise<void> {
    await this.choiceStore.loadMore();
  }

  async goTo(page: number, quiet = false): Promise<void> {
    const requestId = this.tracker.start(quiet);
    this.loading.set(true);
    this.error.set(null);
    try {
      const rows = await this.api.invoke(listPeople, {
        search: this.searchState() || undefined,
        include_archived: this.archivedState(),
        limit: PAGE_SIZE,
        offset: offsetOf(page),
      });
      if (!this.tracker.settle(requestId, 'ready')) {
        return;
      }
      this.peopleState.set(rows.items);
      this.totalState.set(rows.total);
      this.pageState.set(page);
    } catch {
      if (!this.tracker.settle(requestId, 'error')) {
        return;
      }
      this.error.set('Could not load the people.');
    } finally {
      if (this.tracker.isCurrent(requestId)) {
        this.loading.set(false);
      }
    }
  }

  private async refresh(): Promise<void> {
    const currentPage = this.pageState();
    await this.goTo(currentPage, true);
    if (this.peopleState().length === 0 && currentPage > 1) {
      await this.goTo(currentPage - 1, true);
    }
  }

  async add(body: PersonCreate): Promise<PersonRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const created = await this.api.invoke(createPerson, { body });
      await this.goTo(this.pageState());
      this.choiceStore.prepend(created);
      void this.counts.load();
      return created;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not create the person.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async edit(personId: string, body: PersonUpdate): Promise<PersonRead | null> {
    if (this.saving()) return null;
    this.saving.set(true);
    this.error.set(null);
    try {
      const updated = await this.api.invoke(updatePerson, { person_id: personId, body });
      this.peopleState.update((rows) => rows.map((row) => (row.id === personId ? updated : row)));
      return updated;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the person.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async archive(personId: string): Promise<void> {
    await this.api.invoke(archivePerson, { person_id: personId });
    await this.refresh();
    void this.counts.load();
  }

  async restore(personId: string): Promise<void> {
    await this.api.invoke(restorePerson, { person_id: personId });
    await this.refresh();
    void this.counts.load();
  }

  async delete(personId: string): Promise<void> {
    await this.api.invoke(deletePerson, { person_id: personId });
    await this.refresh();
    void this.counts.load();
  }

  async get(personId: string): Promise<PersonRead | null> {
    try {
      return await this.api.invoke(getPerson, { person_id: personId });
    } catch {
      this.error.set('Could not load the person.');
      return null;
    }
  }

  async expenseSummary(personId: string): Promise<PersonExpenseSummary | null> {
    try {
      return await this.api.invoke(getPersonExpenseSummary, { person_id: personId });
    } catch {
      return null;
    }
  }

  /** Advance balances for the person in every active project, one row per project; null when any request fails. */
  async balances(personId: string): Promise<PersonProjectBalance[] | null> {
    try {
      return await this.balancesIn(await activeProjects(this.api), personId);
    } catch {
      return null;
    }
  }

  /** Balances, expenses paid and advances for one person across active projects; each part is null when it fails. */
  async activity(personId: string): Promise<PersonActivity> {
    let projects: ProjectRead[];
    try {
      projects = await activeProjects(this.api);
    } catch {
      return { balances: null, expenses: null, advances: null };
    }
    const [balances, expenses, advances] = await Promise.all([
      this.balancesIn(projects, personId).catch(() => null),
      recordExpenses(this.api, projects, { paid_by_id: personId }).catch(() => null),
      this.advancesIn(projects, personId).catch(() => null),
    ]);
    return { balances, expenses, advances };
  }

  /** Advance balances of every person across active projects, keyed by person id; null when any request fails. */
  async allBalances(): Promise<Map<string, PersonProjectBalance[]> | null> {
    try {
      const rows = await this.balancesIn(await activeProjects(this.api));
      const byPerson = new Map<string, PersonProjectBalance[]>();
      for (const row of rows) {
        byPerson.set(row.person_id, [...(byPerson.get(row.person_id) ?? []), row]);
      }
      return byPerson;
    } catch {
      return null;
    }
  }

  private async balancesIn(
    projects: ProjectRead[],
    personId?: string,
  ): Promise<PersonProjectBalance[]> {
    const perProject = await Promise.all(
      projects.map((project) =>
        allPages((offset) =>
          this.api.invoke(listBalances, {
            project_id: project.id,
            limit: PICKER_PAGE_SIZE,
            offset,
          }),
        ),
      ),
    );
    const names = new Map(projects.map((project) => [project.id, project.name]));
    return perProject
      .flat()
      .filter((row) => personId === undefined || row.person_id === personId)
      .map((row) => ({ ...row, project_name: names.get(row.project_id) ?? '' }));
  }

  private async advancesIn(projects: ProjectRead[], personId: string): Promise<PersonAdvance[]> {
    const perProject = await Promise.all(
      projects.map(async (project) => {
        const rows = await allPages((offset) =>
          this.api.invoke(listAdvances, {
            project_id: project.id,
            limit: PICKER_PAGE_SIZE,
            offset,
          }),
        );
        return rows
          .filter((row) => row.person_id === personId)
          .map((row) => ({
            ...row,
            project_name: project.name,
            currency_code: project.currency_code,
            currency_exponent: project.currency_exponent,
          }));
      }),
    );
    return perProject.flat().sort((a, b) => b.given_on.localeCompare(a.given_on));
  }
}
