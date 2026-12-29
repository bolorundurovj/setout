import { Injectable, inject, signal } from '@angular/core';
import {
  AgreementRead,
  Api,
  CostType,
  DeliveryPage,
  ExpenseRead,
  HomeExpenseSummary,
  HomeLatest,
  HomeMonths,
  HomeProject,
  HomeProjects,
  HomeSummary,
  ProjectBudget,
  ProjectRead,
  getExpense,
  getHomeLatest,
  getHomeMonths,
  getHomeProjects,
  getHomeSummary,
  getPerson,
  getProjectBudget,
  getVendor,
  listAgreements,
  listAllDeliveries,
  listExpenses,
  listProjects,
} from '@setout/api-client';
import { detailOf } from '../api-error';
import { PICKER_PAGE_SIZE } from '../ui/paging';
import { LoadTracker } from '../ui/request-status';

const LOAD_ERROR = 'Could not load Home.';

/** Rows shown in Latest Expenses; the server sends a few more. */
export const LATEST_SHOWN = 4;

/** Who an expense was paid to or by, and its cost type and receipts, for its second line. */
export interface HomeExpenseDetail {
  id: string;
  vendor: string | null;
  payer: string | null;
  cost_type: CostType | null;
  attachment_count: number;
}

@Injectable({
  providedIn: 'root',
})
export class HomeService {
  private readonly api = inject(Api);

  private readonly tracker = new LoadTracker();
  // Detail requests from an earlier load or currency are dropped when they finish late.
  private generation = 0;

  readonly currency = signal<string | null>(null);
  readonly summary = signal<HomeSummary | null>(null);
  readonly months = signal<HomeMonths | null>(null);
  readonly projects = signal<HomeProjects | null>(null);
  readonly recent = signal<HomeLatest | null>(null);
  readonly deliveries = signal<DeliveryPage | null>(null);
  readonly projectDetails = signal<ProjectRead[] | null>(null);
  readonly budgets = signal<ProjectBudget[] | null>(null);
  readonly agreements = signal<AgreementRead[] | null>(null);
  readonly expenseDetails = signal<HomeExpenseDetail[] | null>(null);
  readonly uncategorised = signal<ExpenseRead | null>(null);
  readonly status = this.tracker.status;
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async load(): Promise<void> {
    const requestId = this.tracker.start();
    this.loading.set(true);
    this.error.set(null);
    const summary = await this.read(() => this.api.invoke(getHomeSummary, this.currencyParams()));
    if (!this.tracker.settle(requestId, summary ? 'ready' : 'error')) {
      return;
    }
    this.summary.set(summary);
    if (summary?.currency_code && !this.currency()) {
      this.currency.set(summary.currency_code);
    }
    this.loading.set(false);
    await this.loadSections(summary);
  }

  async selectCurrency(code: string): Promise<void> {
    if (code === this.currency()) {
      return;
    }
    this.currency.set(code);
    this.months.set(null);
    this.projects.set(null);
    this.recent.set(null);
    this.clearDetails();
    await this.load();
  }

  private async loadSections(summary: HomeSummary | null): Promise<void> {
    const generation = ++this.generation;
    await Promise.all([
      this.read(() => this.api.invoke(getHomeMonths, this.currencyParams())).then((response) =>
        this.months.set(response),
      ),
      this.read(() => this.loadAllProjects()).then(async (response) => {
        this.projects.set(response);
        await this.loadProjectDetails(response?.rows ?? [], generation);
      }),
      this.read(() => this.api.invoke(getHomeLatest, this.currencyParams())).then(
        async (response) => {
          this.recent.set(response);
          await this.loadExpenseDetails(response?.rows.slice(0, LATEST_SHOWN) ?? [], generation);
        },
      ),
      this.read(() =>
        this.api.invoke(listAllDeliveries, {
          outstanding_only: true,
          sort: 'expected',
          limit: PICKER_PAGE_SIZE,
        }),
      ).then((response) => this.deliveries.set(response)),
      this.loadUncategorised(summary, generation),
    ]);
  }

  /** Notes and land, category budgets and agreements for each project on Home. */
  private async loadProjectDetails(rows: HomeProject[], generation: number): Promise<void> {
    if (!rows.length) {
      this.projectDetails.set([]);
      this.budgets.set([]);
      this.agreements.set([]);
      return;
    }
    const [details, budgets, agreements] = await Promise.all([
      this.quiet(() => this.loadActiveProjects()),
      Promise.all(
        rows
          .filter((row) => row.budgeted_amount > 0)
          .map((row) =>
            this.quiet(() => this.api.invoke(getProjectBudget, { project_id: row.id })),
          ),
      ),
      Promise.all(
        rows.map((row) =>
          this.quiet(() =>
            this.api.invoke(listAgreements, { project_id: row.id, limit: PICKER_PAGE_SIZE }),
          ),
        ),
      ),
    ]);
    if (generation !== this.generation) {
      return;
    }
    this.projectDetails.set(details ?? []);
    this.budgets.set(budgets.filter((budget): budget is ProjectBudget => budget !== null));
    this.agreements.set(agreements.flatMap((page) => page?.items ?? []));
  }

  private async loadExpenseDetails(rows: HomeExpenseSummary[], generation: number): Promise<void> {
    const expenses = (
      await Promise.all(
        rows.map((row) => this.quiet(() => this.api.invoke(getExpense, { expense_id: row.id }))),
      )
    ).filter((expense): expense is ExpenseRead => expense !== null);
    const vendorIds = [...new Set(expenses.map((expense) => expense.vendor_id))];
    const payerIds = [...new Set(expenses.map((expense) => expense.paid_by_id))];
    const [vendors, payers] = await Promise.all([
      this.names(
        vendorIds,
        async (id) => (await this.api.invoke(getVendor, { vendor_id: id })).name,
      ),
      this.names(
        payerIds,
        async (id) => (await this.api.invoke(getPerson, { person_id: id })).name,
      ),
    ]);
    if (generation !== this.generation) {
      return;
    }
    this.expenseDetails.set(
      expenses.map((expense) => ({
        id: expense.id,
        vendor: (expense.vendor_id && vendors.get(expense.vendor_id)) || null,
        payer: (expense.paid_by_id && payers.get(expense.paid_by_id)) || null,
        cost_type: expense.cost_type,
        attachment_count: expense.attachment_count,
      })),
    );
  }

  /** The latest uncategorised expense, so a single one can be shown with its date. */
  private async loadUncategorised(summary: HomeSummary | null, generation: number): Promise<void> {
    const alert = summary?.alerts.find((item) => item.kind === 'uncategorised');
    if (!alert?.project_id) {
      this.uncategorised.set(null);
      return;
    }
    const page = await this.quiet(() =>
      this.api.invoke(listExpenses, {
        project_id: alert.project_id!,
        uncategorised_only: true,
        sort: 'recent',
        limit: 1,
      }),
    );
    if (generation === this.generation) {
      this.uncategorised.set(page?.items[0] ?? null);
    }
  }

  private async loadAllProjects(): Promise<HomeProjects> {
    const params = this.currencyParams();
    const rows: HomeProject[] = [];
    let last: HomeProjects | null = null;
    let total = Infinity;
    while (rows.length < total) {
      const response = await this.api.invoke(getHomeProjects, {
        ...params,
        limit: PICKER_PAGE_SIZE,
        offset: rows.length,
      });
      last = response;
      total = response.total;
      rows.push(...response.rows);
      if (response.rows.length === 0) {
        break;
      }
    }
    return {
      rows,
      total: last?.total ?? rows.length,
      limit: last?.limit ?? PICKER_PAGE_SIZE,
      offset: 0,
    };
  }

  /** Active projects only: archived ones are not on Home. */
  private async loadActiveProjects(): Promise<ProjectRead[]> {
    const rows: ProjectRead[] = [];
    let total = Infinity;
    while (rows.length < total) {
      const page = await this.api.invoke(listProjects, {
        limit: PICKER_PAGE_SIZE,
        offset: rows.length,
      });
      total = page.total;
      rows.push(...page.items);
      if (page.items.length === 0) {
        break;
      }
    }
    return rows;
  }

  private async names(
    ids: (string | null)[],
    lookup: (id: string) => Promise<string>,
  ): Promise<Map<string, string>> {
    const found = await Promise.all(
      ids
        .filter((id): id is string => !!id)
        .map(async (id) => [id, await this.quiet(() => lookup(id))] as const),
    );
    return new Map(found.filter((entry): entry is readonly [string, string] => entry[1] !== null));
  }

  private clearDetails(): void {
    this.projectDetails.set(null);
    this.budgets.set(null);
    this.agreements.set(null);
    this.expenseDetails.set(null);
    this.uncategorised.set(null);
  }

  private currencyParams(): { currency: string | null } {
    return { currency: this.currency() };
  }

  private async read<R>(call: () => Promise<R>): Promise<R | null> {
    try {
      return await call();
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? LOAD_ERROR);
      return null;
    }
  }

  /** Extra detail for Home's lines: a failure leaves the plainer line in place. */
  private async quiet<R>(call: () => Promise<R>): Promise<R | null> {
    try {
      return await call();
    } catch {
      return null;
    }
  }
}
