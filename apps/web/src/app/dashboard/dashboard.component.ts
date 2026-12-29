import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type {
  AgreementRead,
  CategoryRead,
  CurrencyChoice,
  DeliveryRead,
  HomeAlert,
  HomeExpenseSummary,
  HomeMonth,
  HomeProject,
  ProjectRead,
} from '@setout/api-client';
import { AuthService } from '../auth/auth.service';
import { NewExpenseService } from '../expenses/new-expense.service';
import { formatAmount, formatMoney, toMajor } from '../budget/money';
import { calendarDay, formatLongToday } from '../shared/dates';
import { ButtonComponent } from '../ui/button.component';
import { budgetBar } from '../ui/budget-bar';
import { IconComponent } from '../ui/icon.component';
import { TopbarComponent } from '../ui/topbar.component';
import { HomeExpenseDetail, HomeService, LATEST_SHOWN } from './home.service';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CHART_MONTHS = 3;
const ATTENTION_CATEGORIES = 3;
const ATTENTION_DELIVERIES = 3;
const ATTENTION_AGREEMENTS = 3;
const NEAR_BUDGET = 90;

const SHORT_DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const LONG_DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });

const COST_TYPES: Record<string, string> = {
  labour: 'Labour',
  material: 'Material',
  fixed: 'Fixed',
};

export type Tone = 'danger' | 'warn' | 'info' | 'neutral';

export interface AttentionItem {
  key: string;
  tone: Tone;
  title: string;
  detail: string;
  /** Shorter wording for phones, where dates are abbreviated. */
  short: { title: string; detail: string } | null;
  /** The project, named on the detail line when another project has an alert with the same title. */
  project?: string;
  link: string[];
  query: Record<string, string> | null;
}

export interface MonthBar {
  month: string;
  label: string;
  amount: number;
  height: number;
  figure: string;
  current: boolean;
}

function monthKey(day: Date): string {
  return `${day.getFullYear()}-${`${day.getMonth() + 1}`.padStart(2, '0')}`;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, IconComponent, RouterLink, TopbarComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  readonly auth = inject(AuthService);
  readonly home = inject(HomeService);
  private readonly router = inject(Router);
  private readonly newExpenseService = inject(NewExpenseService);

  private readonly now = new Date();
  readonly today = formatLongToday(this.now);
  readonly phoneToday = `${WEEKDAY.format(this.now)}, ${LONG_DAY.format(this.now)}`;

  readonly initials = computed(() => this.nameInitials(this.auth.user()?.name || 'Owner'));

  readonly currencies = computed(() => this.home.summary()?.currencies ?? []);
  readonly selectedCurrency = computed(() => this.home.summary()?.currency_code ?? null);
  readonly hasMultipleCurrencies = computed(() => this.currencies().length > 1);

  readonly budgeted = computed(() => this.home.summary()?.budgeted_amount ?? 0);
  readonly spent = computed(() => this.home.summary()?.spent_amount ?? 0);
  readonly remaining = computed(() => Math.abs(this.budgeted() - this.spent()));
  readonly isOverBudget = computed(() => this.budgeted() > 0 && this.spent() > this.budgeted());
  readonly remainingLabel = computed(() => (this.isOverBudget() ? 'Over Budget' : 'Left to Spend'));

  readonly usedLabel = computed(() =>
    this.budgeted() ? `${((this.spent() / this.budgeted()) * 100).toFixed(1)}% of budget used` : '',
  );

  readonly alerts = computed(() => this.home.summary()?.alerts ?? []);

  // Projects with money in them come first, so an empty new project does not push down
  // the one being built; otherwise the server's newest-first order is kept.
  readonly rows = computed(() => {
    const rows = this.home.projects()?.rows ?? [];
    return [
      ...rows.filter((row) => this.hasMoney(row)),
      ...rows.filter((row) => !this.hasMoney(row)),
    ];
  });

  readonly recent = computed(() => (this.home.recent()?.rows ?? []).slice(0, LATEST_SHOWN));

  // The phone shows one project: the first with money in it.
  readonly lead = computed(() => this.rows()[0] ?? null);

  private readonly details = computed(
    () => new Map((this.home.projectDetails() ?? []).map((row) => [row.id, row])),
  );

  private readonly expenseDetails = computed(
    () => new Map((this.home.expenseDetails() ?? []).map((row) => [row.id, row])),
  );

  /** Top-level budget categories of the projects shown; their figures include subcategories. */
  private readonly categories = computed<CategoryRead[] | null>(() => {
    const budgets = this.home.budgets();
    if (!budgets) {
      return null;
    }
    const ids = new Set(this.rows().map((row) => row.id));
    return budgets
      .filter((budget) => ids.has(budget.project_id))
      .flatMap((budget) =>
        budget.categories.filter((category) => !category.parent_id && !category.archived_at),
      );
  });

  readonly expenseCount = computed(() => {
    const projects = this.home.projects();
    return projects ? projects.rows.reduce((sum, row) => sum + row.expense_count, 0) : null;
  });

  readonly spentNote = computed(() => {
    const code = this.selectedCurrency() ?? '';
    const count = this.expenseCount();
    if (count === null) {
      return code;
    }
    return `${plural(count, 'expense', 'expenses')} · ${code}`;
  });

  readonly budgetedNote = computed(() => {
    if (!this.budgeted()) {
      return 'No budget set';
    }
    const categories = this.categories()?.filter((category) => category.budgeted_amount > 0);
    if (categories?.length) {
      return plural(categories.length, 'category', 'categories');
    }
    return plural(this.home.summary()?.currency_project_count ?? 0, 'project', 'projects');
  });

  readonly currencyNote = computed(() => {
    const summary = this.home.summary();
    if (!summary?.project_count || !summary.currency_code) {
      return '';
    }
    const projectLabel = plural(summary.currency_project_count ?? 0, 'project', 'projects');
    if (!this.hasMultipleCurrencies()) {
      return `${projectLabel}, all in ${summary.currency_code}.`;
    }
    return `${projectLabel} in ${summary.currency_code}. Currencies are shown separately and never combined.`;
  });

  /** Outstanding deliveries on the projects shown, in the selected currency. */
  readonly dueDeliveries = computed<DeliveryRead[] | null>(() => {
    const page = this.home.deliveries();
    const projects = this.home.projects();
    if (!page || !projects) {
      return null;
    }
    const ids = new Set(projects.rows.map((row) => row.id));
    return page.items.filter((item) => ids.has(item.project_id));
  });

  readonly deliveriesCount = computed(() => {
    const due = this.dueDeliveries();
    if (due) {
      return String(due.length);
    }
    const alert = this.alerts().find((item) => item.kind === 'deliveries');
    return alert ? (this.leadingCount(alert.detail)?.toString() ?? '—') : '0';
  });

  readonly deliveriesNote = computed(() => {
    const due = this.dueDeliveries();
    if (!due) {
      return '';
    }
    if (!due.length) {
      return 'None outstanding';
    }
    const next = due.find((item) => item.expected);
    if (!next?.expected) {
      return 'No expected dates set';
    }
    const day = LONG_DAY.format(calendarDay(next.expected));
    return next.is_overdue ? `Overdue since ${day}` : `Next on ${day}`;
  });

  readonly attention = computed<AttentionItem[]>(() => {
    const items: AttentionItem[] = this.budgetItems();
    for (const alert of this.alerts()) {
      if (alert.kind === 'deliveries') {
        items.push(...this.deliveryItems(alert));
      } else {
        const item = this.alertItem(alert);
        if (item) {
          items.push(item);
        }
      }
    }
    items.push(...this.agreementItems());
    return this.nameRepeatedProjects(items);
  });

  readonly bars = computed<MonthBar[]>(() => {
    const months = this.home.months();
    if (!months?.months.length) {
      return [];
    }
    const shown = months.months.slice(-CHART_MONTHS);
    const tallest = Math.max(...shown.map((month) => month.amount), 1);
    return shown.map((month, index) => ({
      month: month.month,
      label: this.monthName(month),
      amount: month.amount,
      height: Math.max(2, Math.round((month.amount / tallest) * 100)),
      figure: this.compactMoney(month.amount),
      current: index === shown.length - 1,
    }));
  });

  readonly monthsCaption = computed(() => {
    const keys = this.bars().map((bar) => bar.month);
    const expected = Array.from({ length: CHART_MONTHS }, (_, index) =>
      monthKey(
        new Date(this.now.getFullYear(), this.now.getMonth() - (CHART_MONTHS - 1 - index), 1),
      ),
    );
    return keys.join() === expected.join() ? 'Last three months' : 'Latest months with spending';
  });

  readonly chartLabel = computed(() => {
    const code = this.home.months()?.currency_code ?? '';
    const bars = this.bars()
      .map((bar) => `${bar.label} ${this.money(bar.amount)}`)
      .join(', ');
    return `Spending by month in ${code}: ${bars}`;
  });

  /** Latest expenses from more than one project name their project on the second line. */
  private readonly mixedProjects = computed(
    () => new Set(this.recent().map((row) => row.project_id)).size > 1,
  );

  /** The one project's Expenses tab, when the latest expenses or all projects are one project. */
  readonly allExpensesLink = computed(() => {
    const rows = this.rows();
    const recent = this.recent();
    if (rows.length === 1) {
      return ['/projects', rows[0].id, 'expenses'];
    }
    if (recent.length && !this.mixedProjects()) {
      return ['/projects', recent[0].project_id, 'expenses'];
    }
    return null;
  });

  constructor() {
    queueMicrotask(() => void this.home.load());
  }

  pillLabel(choice: CurrencyChoice): string {
    return `${choice.currency_code} ${choice.project_count}`;
  }

  isSelectedCurrency(choice: CurrencyChoice): boolean {
    return choice.currency_code === this.selectedCurrency();
  }

  showCurrency(choice: CurrencyChoice): void {
    void this.home.selectCurrency(choice.currency_code);
  }

  money(minor: number): string {
    const summary = this.home.summary();
    if (!summary?.currency_code) {
      return this.formatAmount(minor);
    }
    return formatMoney(minor, summary.currency_code, summary.currency_exponent ?? 2);
  }

  formatAmount(minor: number): string {
    return formatAmount(minor, this.home.summary()?.currency_exponent ?? 2);
  }

  /** Short bar labels such as ₦469k and ₦1.23m. */
  compactMoney(minor: number): string {
    const summary = this.home.summary();
    const major = toMajor(minor, summary?.currency_exponent ?? 2);
    const options: Intl.NumberFormatOptions = {
      notation: 'compact',
      maximumSignificantDigits: 3,
    };
    let text: string;
    try {
      text = summary?.currency_code
        ? new Intl.NumberFormat('en', {
            ...options,
            style: 'currency',
            currency: summary.currency_code,
            currencyDisplay: 'narrowSymbol',
          }).format(major)
        : new Intl.NumberFormat('en', options).format(major);
    } catch {
      text = new Intl.NumberFormat('en', options).format(major);
    }
    return text.replace(/([KMBT])$/, (suffix) => suffix.toLowerCase());
  }

  monthName(month: HomeMonth): string {
    const [, index] = month.month.split('-');
    return MONTHS[Number(index) - 1] ?? month.month;
  }

  nameInitials(name: string): string {
    return name
      .split(/[\s,]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join('');
  }

  rowMoney(row: { currency_code: string; currency_exponent: number }, minor: number): string {
    return formatMoney(minor, row.currency_code, row.currency_exponent);
  }

  rowIsOverBudget(row: HomeProject): boolean {
    return row.budgeted_amount > 0 && row.spent_amount > row.budgeted_amount;
  }

  rowIsNearBudget(row: HomeProject): boolean {
    return !this.rowIsOverBudget(row) && this.rowPercent(row) >= NEAR_BUDGET;
  }

  rowPercent(row: HomeProject): number {
    return row.budgeted_amount ? Math.round((row.spent_amount / row.budgeted_amount) * 100) : 0;
  }

  overPercent(row: HomeProject): number {
    return this.rowPercent(row) - 100;
  }

  rowFill(row: HomeProject): number {
    return budgetBar(row.budgeted_amount, row.spent_amount).fill;
  }

  rowOverBudgetPercent(row: HomeProject): number {
    return budgetBar(row.budgeted_amount, row.spent_amount).over;
  }

  isEmptyProject(row: HomeProject): boolean {
    return !row.budgeted_amount && !row.expense_count;
  }

  /** The project's notes and land record, or its expense count when it has neither. */
  rowLine(row: HomeProject): string {
    if (this.isEmptyProject(row)) {
      return 'No budget or expenses yet';
    }
    const detail = this.details().get(row.id);
    const about = [this.firstLine(detail), detail?.land_name ?? ''].filter(Boolean).join(' · ');
    if (about) {
      return about;
    }
    const count = plural(row.expense_count, 'expense', 'expenses');
    return row.budgeted_amount ? count : `No budget set · ${count}`;
  }

  rowBudgetStatus(row: HomeProject): string {
    if (!row.budgeted_amount) {
      return 'No budget set';
    }
    const gap = this.rowMoney(row, Math.abs(row.budgeted_amount - row.spent_amount));
    const used = `${this.rowPercent(row)}% used`;
    return this.rowIsOverBudget(row) ? `${gap} over · ${used}` : `${gap} left · ${used}`;
  }

  formatDate(row: HomeExpenseSummary): string {
    return SHORT_DAY.format(calendarDay(row.spent_on));
  }

  categoryLabel(row: HomeExpenseSummary): string {
    return row.category_name ?? 'Uncategorised';
  }

  /** The vendor or payer, then the receipts or the cost type. */
  expenseLine(row: HomeExpenseSummary): string {
    const detail = this.expenseDetails().get(row.id);
    const parts = this.mixedProjects() || !detail ? [row.project_name] : [];
    if (detail) {
      if (detail.vendor) {
        parts.push(detail.vendor);
      } else if (detail.payer) {
        parts.push(`Paid by ${detail.payer}`);
      }
      const kind = this.expenseKind(detail);
      if (kind) {
        parts.push(kind);
      }
    }
    return parts.join(' · ');
  }

  /** The phone's second line: who, or the category, then the date. */
  expensePhoneLine(row: HomeExpenseSummary): string {
    const detail = this.expenseDetails().get(row.id);
    const who = detail?.vendor ?? detail?.payer ?? this.categoryLabel(row);
    return `${who} · ${this.formatDate(row)}`;
  }

  expenseQuery(row: HomeExpenseSummary): Record<string, string> {
    return { expense: row.id };
  }

  /** Bar height as a share of the column, leaving room for the figure above it. */
  fillHeight(bar: MonthBar): string {
    return `calc((100% - 26px) * ${bar.height / 100})`;
  }

  barTitle(bar: MonthBar): string {
    return `${bar.label}: ${this.money(bar.amount)}`;
  }

  newExpense(): void {
    this.newExpenseService.open(null);
  }

  newProject(): void {
    void this.router.navigate(['/projects'], { queryParams: { add: 1 } });
  }

  private nameRepeatedProjects(items: AttentionItem[]): AttentionItem[] {
    const seen = new Map<string, number>();
    for (const item of items) {
      seen.set(item.title, (seen.get(item.title) ?? 0) + 1);
    }
    return items.map((item) => {
      if (!item.project || (seen.get(item.title) ?? 0) < 2) {
        return item;
      }
      const name = (detail: string) => `${detail} · ${item.project}`;
      return {
        ...item,
        detail: name(item.detail),
        short: item.short ? { ...item.short, detail: name(item.short.detail) } : null,
      };
    });
  }

  private hasMoney(row: HomeProject): boolean {
    return row.spent_amount > 0 || row.budgeted_amount > 0;
  }

  private firstLine(detail: ProjectRead | undefined): string {
    const line = detail?.notes?.trim().split('\n')[0]?.trim() ?? '';
    return line.replace(/\.$/, '');
  }

  private expenseKind(detail: HomeExpenseDetail): string {
    if (detail.attachment_count) {
      return plural(detail.attachment_count, 'receipt', 'receipts');
    }
    return detail.cost_type ? (COST_TYPES[detail.cost_type] ?? detail.cost_type) : '';
  }

  private leadingCount(text: string): number | null {
    const match = /^(\d+)/.exec(text.trim());
    return match ? Number(match[1]) : null;
  }

  private projectRow(projectId: string): HomeProject | undefined {
    return this.rows().find((row) => row.id === projectId);
  }

  /**
   * Categories over budget, largest overspend first. A project over budget with no
   * category over (its uncategorised spending tips it over) is listed as a project.
   */
  private budgetItems(): AttentionItem[] {
    const categories = this.categories() ?? [];
    const over = categories
      .filter((category) => category.budgeted_amount > 0)
      .filter((category) => category.spent_amount > category.budgeted_amount)
      .sort((a, b) => b.spent_amount - b.budgeted_amount - (a.spent_amount - a.budgeted_amount));
    const items: AttentionItem[] = over.slice(0, ATTENTION_CATEGORIES).flatMap((category) => {
      const row = this.projectRow(category.project_id);
      if (!row) {
        return [];
      }
      const percent = Math.round((category.spent_amount / category.budgeted_amount) * 100) - 100;
      return [
        {
          key: `category-${category.id}`,
          tone: 'danger',
          title: `${category.name} is ${percent}% over`,
          detail: `${this.rowMoney(row, category.spent_amount)} spent of ${this.rowMoney(row, category.budgeted_amount)}`,
          short: null,
          project: row.name,
          link: ['/projects', row.id, 'budget'],
          query: null,
        },
      ];
    });
    const withCategory = new Set(over.map((category) => category.project_id));
    for (const row of this.rows()) {
      if (this.rowIsOverBudget(row) && !withCategory.has(row.id)) {
        items.push({
          key: `over-${row.id}`,
          tone: 'danger',
          title: `${row.name} is ${this.overPercent(row)}% over budget`,
          detail: `${this.rowMoney(row, row.spent_amount)} spent of ${this.rowMoney(row, row.budgeted_amount)}`,
          short: null,
          link: ['/projects', row.id, 'overview'],
          query: null,
        });
      }
    }
    return items;
  }

  private alertItem(alert: HomeAlert): AttentionItem | null {
    const projectId = alert.project_id ?? this.rows()[0]?.id;
    if (!projectId) {
      return null;
    }
    if (alert.kind === 'uncategorised') {
      return this.uncategorisedItem(alert, projectId);
    }
    return {
      key: alert.kind,
      tone: alert.urgent ? 'warn' : 'neutral',
      title: alert.title,
      detail: alert.detail,
      short: null,
      link: ['/projects', projectId, 'overview'],
      query: null,
    };
  }

  private uncategorisedItem(alert: HomeAlert, projectId: string): AttentionItem {
    const count = this.leadingCount(alert.detail);
    const projects = /across (\d+) projects/.exec(alert.detail)?.[1];
    const amount = alert.amount ? this.money(alert.amount) : '';
    const latest = this.home.uncategorised();
    const title =
      count === null
        ? alert.title
        : `${count} ${count === 1 ? 'expense has' : 'expenses have'} no category`;
    let detail = [amount, projects ? `across ${projects} projects` : ''].filter(Boolean).join(' ');
    let short: AttentionItem['short'] = null;
    if (latest && count === 1 && amount) {
      const day = calendarDay(latest.spent_on);
      detail = `${amount} on ${LONG_DAY.format(day)}`;
      short = { title, detail: `${amount} · ${SHORT_DAY.format(day)}` };
    }
    return {
      key: 'uncategorised',
      tone: 'warn',
      title,
      detail,
      short,
      link: ['/projects', projectId, 'expenses'],
      query: { uncategorised: '1' },
    };
  }

  private deliveryItems(alert: HomeAlert): AttentionItem[] {
    const due = this.dueDeliveries();
    if (!due?.length) {
      const projectId = alert.project_id ?? this.rows()[0]?.id;
      if (!projectId) {
        return [];
      }
      return [
        {
          key: 'deliveries',
          tone: 'info',
          title: alert.title,
          detail: alert.detail,
          short: null,
          link: ['/projects', projectId, 'commitments'],
          query: null,
        },
      ];
    }
    return due.slice(0, ATTENTION_DELIVERIES).map((delivery) => ({
      key: `delivery-${delivery.id}`,
      tone: delivery.is_overdue ? 'warn' : 'info',
      title: this.deliveryTitle(delivery, LONG_DAY),
      detail: delivery.vendor_name ? `${delivery.vendor_name} · paid` : 'Paid',
      short: {
        title: this.deliveryTitle(delivery, SHORT_DAY),
        detail: delivery.vendor_name ?? 'Paid',
      },
      project: this.projectRow(delivery.project_id)?.name,
      link: ['/projects', delivery.project_id, 'commitments'],
      query: null,
    }));
  }

  private deliveryTitle(delivery: DeliveryRead, format: Intl.DateTimeFormat): string {
    if (!delivery.expected) {
      return `${delivery.description} not yet delivered`;
    }
    const day = format.format(calendarDay(delivery.expected));
    return delivery.is_overdue
      ? `${delivery.description} overdue since ${day}`
      : `${delivery.description} due ${day}`;
  }

  /** Agreements with money still to pay, largest balance first. */
  private agreementItems(): AttentionItem[] {
    return (this.home.agreements() ?? [])
      .filter((agreement) => !agreement.archived_at && agreement.balance_amount > 0)
      .sort((a, b) => b.balance_amount - a.balance_amount)
      .slice(0, ATTENTION_AGREEMENTS)
      .flatMap((agreement) => {
        const row = this.projectRow(agreement.project_id);
        return row ? [this.agreementItem(agreement, row)] : [];
      });
  }

  private agreementItem(agreement: AgreementRead, row: HomeProject): AttentionItem {
    return {
      key: `agreement-${agreement.id}`,
      tone: 'neutral',
      title: `${agreement.vendor_name}: ${this.rowMoney(row, agreement.balance_amount)} left to pay`,
      detail: `${this.rowMoney(row, agreement.paid_amount)} of ${this.rowMoney(row, agreement.agreed_amount)} paid`,
      short: null,
      project: row.name,
      link: ['/projects', row.id, 'commitments'],
      query: null,
    };
  }
}
