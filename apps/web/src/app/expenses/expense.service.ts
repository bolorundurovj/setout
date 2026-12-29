import { Injectable, inject, signal } from '@angular/core';
import { detailOf } from '../api-error';
import {
  Api,
  BulkCategoriseExpenses,
  ExpenseCreate,
  ExpenseSort,
  ExpenseUpdate,
  ExpenseRead,
  ProjectMonths,
  ProjectExpenseSummary,
  CategorySuggestion,
  archiveExpense,
  categoriseExpenses,
  createExpense,
  deleteExpense,
  getExpense,
  getProjectExpenseSummary,
  getProjectMonths,
  listExpenses,
  restoreExpense,
  suggestCategory,
  updateExpense,
} from '@setout/api-client';
import { PAGE_SIZE, offsetOf } from '../ui/paging';
import { KeyedLoadTracker, LoadTracker, type RequestStatus } from '../ui/request-status';

/** Placeholder category id for expenses without a category. */
export const UNCATEGORISED = 'uncategorised';

export interface ExpensePage {
  rows: ExpenseRead[];
  total: number;
  page: number;
}

/** One month of the filtered expense list, with that month's count and total. */
export interface MonthGroup extends ExpensePage {
  amount: number;
}

export interface ExpenseFilters {
  search?: string;
  categoryId?: string;
  uncategorisedOnly?: boolean;
  vendorId?: string;
  paidById?: string;
  itemId?: string;
  from?: string;
  to?: string;
  sort?: ExpenseSort;
  includeArchived?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ExpenseService {
  private readonly api = inject(Api);

  private readonly state = signal<ExpenseRead[]>([]);
  private readonly summaryState = signal<ProjectExpenseSummary | null>(null);
  private readonly totalState = signal(0);
  private readonly pageState = signal(1);
  // Keyed by project and then category or month, so one project's rows never show in another.
  private readonly byCategoryState = signal<Record<string, ExpensePage>>({});
  private readonly monthsState = signal<ProjectMonths | null>(null);
  private readonly byMonthState = signal<Record<string, ExpensePage>>({});
  private readonly filterState = signal<ExpenseFilters>({});
  private readonly totalAmountState = signal(0);
  private readonly groupState = signal<Record<string, MonthGroup>>({});
  private readonly lastSavedState = signal<ExpenseRead | null>(null);
  private groupFilters: ExpenseFilters = {};
  private groupGeneration = 0;

  private readonly tracker = new LoadTracker();
  private readonly monthsTracker = new LoadTracker();
  private readonly categoryTracker = new KeyedLoadTracker();
  private readonly monthTracker = new KeyedLoadTracker();
  private readonly groupTracker = new KeyedLoadTracker();

  readonly expenses = this.state.asReadonly();
  readonly status = this.tracker.status;
  readonly monthsStatus = this.monthsTracker.status;
  readonly summary = this.summaryState.asReadonly();
  readonly total = this.totalState.asReadonly();
  readonly months = this.monthsState.asReadonly();
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly page = this.pageState.asReadonly();
  readonly totalAmount = this.totalAmountState.asReadonly();
  /** The expense created most recently in this session, until it is undone or dismissed. */
  readonly lastSaved = this.lastSavedState.asReadonly();

  /** The loaded page of a project's expenses in one category, if any. */
  categoryPage(projectId: string, categoryId: string): ExpensePage | undefined {
    return this.byCategoryState()[cacheKey(projectId, categoryId)];
  }

  /** The loaded page of a project's expenses in one month, if any. */
  monthPage(projectId: string, month: string): ExpensePage | undefined {
    return this.byMonthState()[cacheKey(projectId, month)];
  }

  /** The loaded page of one month of the filtered list, if any. */
  monthGroup(projectId: string, month: string): MonthGroup | undefined {
    return this.groupState()[cacheKey(projectId, month)];
  }

  monthGroupStatus(projectId: string, month: string): RequestStatus {
    return this.groupTracker.status(cacheKey(projectId, month));
  }

  categoryStatus(projectId: string, categoryId: string): RequestStatus {
    return this.categoryTracker.status(cacheKey(projectId, categoryId));
  }

  monthStatus(projectId: string, month: string): RequestStatus {
    return this.monthTracker.status(cacheKey(projectId, month));
  }

  async load(projectId: string, filters: ExpenseFilters = {}): Promise<void> {
    this.filterState.set(filters);
    await this.goTo(projectId, 1);
  }

  async goTo(projectId: string, page: number, quiet = false): Promise<void> {
    const requestId = this.tracker.start(quiet);
    this.error.set(null);
    let loaded = false;
    try {
      const filters = this.filterState();
      const rows = await this.api.invoke(listExpenses, {
        project_id: projectId,
        search: filters.search || undefined,
        category_id: filters.categoryId || undefined,
        uncategorised_only: filters.uncategorisedOnly || undefined,
        vendor_id: filters.vendorId || undefined,
        paid_by_id: filters.paidById || undefined,
        item_id: filters.itemId || undefined,
        spent_from: filters.from || undefined,
        spent_to: filters.to || undefined,
        sort: filters.sort ?? 'recent',
        include_archived: filters.includeArchived ?? false,
        limit: PAGE_SIZE,
        offset: offsetOf(page),
      });
      loaded = true;
      if (this.tracker.isCurrent(requestId)) {
        this.state.set(rows.items);
        this.totalState.set(rows.total);
        this.totalAmountState.set(rows.total_amount);
        this.pageState.set(page);
      }
    } catch {
      if (this.tracker.isCurrent(requestId)) {
        this.error.set('Could not load expenses.');
      }
    }
    // Settles after the summary, which can add an Uncategorised row to an empty list.
    await this.loadSummary(projectId);
    this.tracker.settle(requestId, loaded ? 'ready' : 'error');
  }

  async loadSummary(projectId: string): Promise<void> {
    try {
      this.summaryState.set(
        await this.api.invoke(getProjectExpenseSummary, { project_id: projectId }),
      );
    } catch {
      this.summaryState.set(null);
    }
  }

  async loadForCategory(
    projectId: string,
    categoryId: string,
    page = 1,
    quiet = false,
  ): Promise<void> {
    const key = cacheKey(projectId, categoryId);
    const requestId = this.categoryTracker.start(key, quiet);
    try {
      const rows = await this.api.invoke(listExpenses, {
        project_id: projectId,
        category_id: categoryId === UNCATEGORISED ? undefined : categoryId,
        uncategorised_only: categoryId === UNCATEGORISED,
        limit: PAGE_SIZE,
        offset: offsetOf(page),
      });
      if (this.categoryTracker.settle(key, requestId, 'ready')) {
        this.byCategoryState.update((all) => ({
          ...all,
          [key]: { rows: rows.items, total: rows.total, page },
        }));
      }
    } catch {
      this.categoryTracker.settle(key, requestId, 'error');
    }
  }

  async loadMonths(projectId: string, quiet = false): Promise<void> {
    const requestId = this.monthsTracker.start(quiet);
    if (!quiet) this.error.set(null);
    try {
      const months = await this.api.invoke(getProjectMonths, { project_id: projectId });
      if (this.monthsTracker.settle(requestId, 'ready')) {
        this.monthsState.set(months);
      }
    } catch {
      if (this.monthsTracker.settle(requestId, 'error')) {
        this.monthsState.set(null);
        this.error.set('Could not load the expense summary.');
      }
    }
  }

  async loadForMonth(projectId: string, month: string, page = 1, quiet = false): Promise<void> {
    const key = cacheKey(projectId, month);
    const requestId = this.monthTracker.start(key, quiet);
    try {
      const rows = await this.api.invoke(listExpenses, {
        project_id: projectId,
        month,
        limit: PAGE_SIZE,
        offset: offsetOf(page),
      });
      if (this.monthTracker.settle(key, requestId, 'ready')) {
        this.byMonthState.update((all) => ({
          ...all,
          [key]: { rows: rows.items, total: rows.total, page },
        }));
      }
    } catch {
      this.monthTracker.settle(key, requestId, 'error');
    }
  }

  /** Forgets every loaded month group, so a new set of filters starts from nothing. */
  resetMonthGroups(filters: ExpenseFilters): void {
    this.groupGeneration++;
    this.groupFilters = filters;
    this.groupState.set({});
  }

  /** Loads one month of the list with the filters given to {@link resetMonthGroups}. */
  async loadMonthGroup(projectId: string, month: string, page = 1, quiet = false): Promise<void> {
    const key = cacheKey(projectId, month);
    const generation = this.groupGeneration;
    const filters = this.groupFilters;
    const requestId = this.groupTracker.start(key, quiet);
    try {
      const rows = await this.api.invoke(listExpenses, {
        project_id: projectId,
        month,
        search: filters.search || undefined,
        category_id: filters.categoryId || undefined,
        uncategorised_only: filters.uncategorisedOnly || undefined,
        vendor_id: filters.vendorId || undefined,
        paid_by_id: filters.paidById || undefined,
        item_id: filters.itemId || undefined,
        spent_from: filters.from || undefined,
        spent_to: filters.to || undefined,
        sort: filters.sort ?? 'recent',
        include_archived: filters.includeArchived ?? false,
        limit: PAGE_SIZE,
        offset: offsetOf(page),
      });
      if (
        this.groupTracker.settle(key, requestId, 'ready') &&
        generation === this.groupGeneration
      ) {
        if (rows.items.length === 0 && page > 1) {
          await this.loadMonthGroup(projectId, month, page - 1, true);
          return;
        }
        this.groupState.update((all) => ({
          ...all,
          [key]: { rows: rows.items, total: rows.total, amount: rows.total_amount, page },
        }));
      }
    } catch {
      this.groupTracker.settle(key, requestId, 'error');
    }
  }

  markSaved(expense: ExpenseRead | null): void {
    this.lastSavedState.set(expense);
  }

  /**
   * The category most past expenses with similar descriptions used. Tries the whole
   * description first, then its longest word.
   */
  async suggestFromDescription(projectId: string, description: string): Promise<string | null> {
    const text = description.trim();
    if (text.length < 3) return null;
    const longest = text
      .split(/\s+/)
      .filter((word) => /[a-z]/i.test(word))
      .sort((a, b) => b.length - a.length)[0];
    const queries = [text];
    if (longest && longest.length >= 3 && longest.toLowerCase() !== text.toLowerCase()) {
      queries.push(longest);
    }
    for (const search of queries) {
      try {
        const rows = await this.api.invoke(listExpenses, {
          project_id: projectId,
          search,
          limit: 20,
          offset: 0,
        });
        const counts = new Map<string, number>();
        for (const row of rows.items) {
          if (row.category_id) counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
        }
        let best: string | null = null;
        let bestCount = 0;
        for (const [id, count] of counts) {
          if (count > bestCount) {
            best = id;
            bestCount = count;
          }
        }
        if (best) return best;
      } catch {
        return null;
      }
    }
    return null;
  }

  async get(expenseId: string): Promise<ExpenseRead | null> {
    try {
      return await this.api.invoke(getExpense, { expense_id: expenseId });
    } catch {
      return null;
    }
  }

  async suggestCategory(
    projectId: string,
    itemId?: string,
    vendorId?: string,
  ): Promise<CategorySuggestion | null> {
    try {
      return await this.api.invoke(suggestCategory, {
        project_id: projectId,
        item_id: itemId || undefined,
        vendor_id: vendorId || undefined,
      });
    } catch {
      return null;
    }
  }

  async add(projectId: string, body: ExpenseCreate): Promise<ExpenseRead | null> {
    if (this.saving()) return null;
    this.saving.set(true);
    this.error.set(null);
    try {
      const created = await this.api.invoke(createExpense, { project_id: projectId, body });
      await this.goTo(projectId, this.pageState(), true);
      await this.reloadCached(projectId);
      return created;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the expense.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async update(
    projectId: string,
    expenseId: string,
    body: ExpenseUpdate,
  ): Promise<ExpenseRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const updated = await this.api.invoke(updateExpense, { expense_id: expenseId, body });
      this.state.update((rows) => rows.map((row) => (row.id === expenseId ? updated : row)));
      await this.loadSummary(projectId);
      await this.reloadCached(projectId);
      return updated;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not update the expense.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async categorise(projectId: string, body: BulkCategoriseExpenses): Promise<number | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const result = await this.api.invoke(categoriseExpenses, { project_id: projectId, body });
      await this.refresh(projectId);
      return result.categorised_count;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not assign a category to those expenses.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async archive(projectId: string, expenseId: string): Promise<void> {
    await this.api.invoke(archiveExpense, { expense_id: expenseId });
    await this.refresh(projectId);
  }

  async restore(projectId: string, expenseId: string): Promise<void> {
    await this.api.invoke(restoreExpense, { expense_id: expenseId });
    await this.refresh(projectId);
  }

  async delete(projectId: string, expenseId: string): Promise<void> {
    await this.api.invoke(deleteExpense, { expense_id: expenseId });
    await this.refresh(projectId);
  }

  private async refresh(projectId: string): Promise<void> {
    const currentPage = this.pageState();
    await this.goTo(projectId, currentPage, true);
    if (this.state().length === 0 && currentPage > 1) {
      await this.goTo(projectId, currentPage - 1, true);
    }
    await this.reloadCached(projectId);
  }

  /** Reload a project's cached category and month pages so they don't show stale rows. */
  private async reloadCached(projectId: string): Promise<void> {
    const prefix = cacheKey(projectId, '');
    const reloads: Promise<void>[] = [];
    for (const [key, cached] of Object.entries(this.byCategoryState())) {
      if (key.startsWith(prefix)) {
        reloads.push(this.loadForCategory(projectId, key.slice(prefix.length), cached.page, true));
      }
    }
    for (const [key, cached] of Object.entries(this.byMonthState())) {
      if (key.startsWith(prefix)) {
        reloads.push(this.loadForMonth(projectId, key.slice(prefix.length), cached.page, true));
      }
    }
    for (const [key, cached] of Object.entries(this.groupState())) {
      if (key.startsWith(prefix)) {
        reloads.push(this.loadMonthGroup(projectId, key.slice(prefix.length), cached.page, true));
      }
    }
    if (this.monthsState()?.project_id === projectId) {
      reloads.push(this.loadMonths(projectId, true));
    }
    await Promise.all(reloads);
  }
}

function cacheKey(projectId: string, id: string): string {
  return `${projectId}/${id}`;
}
