import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { CategoryRead, ExpenseRead, ProjectRead } from '@setout/api-client';
import { BudgetService } from '../budget/budget.service';
import { formatMoney, formatNumber } from '../budget/money';
import { formatDay } from '../shared/dates';
import { ExpenseService, UNCATEGORISED, type ExpensePage } from '../expenses/expense.service';
import { PaginationComponent } from '../ui/pagination.component';
import type { RequestStatus } from '../ui/request-status';
import { symbolAmount, usedPercent, usedTone } from './amounts';

/** A category row, or the row for expenses without a category. */
export interface CompareRow {
  id: string;
  name: string;
  budgeted: number;
  spent: number;
  count: number;
  isUncategorised: boolean;
  isSubcategory?: boolean;
}

/** Top-level categories in budget order, each followed by its subcategories. */
function parentFirst(categories: CategoryRead[]): CategoryRead[] {
  const ids = new Set(categories.map((category) => category.id));
  const children = new Map<string, CategoryRead[]>();
  const roots: CategoryRead[] = [];
  for (const category of categories) {
    if (category.parent_id && ids.has(category.parent_id)) {
      const siblings = children.get(category.parent_id) ?? [];
      siblings.push(category);
      children.set(category.parent_id, siblings);
    } else {
      roots.push(category);
    }
  }
  const ordered: CategoryRead[] = [];
  const visit = (category: CategoryRead) => {
    ordered.push(category);
    (children.get(category.id) ?? []).forEach(visit);
  };
  roots.forEach(visit);
  return ordered;
}

@Component({
  selector: 'app-budget-compare',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PaginationComponent, RouterLink],
  templateUrl: './budget-compare.component.html',
  styleUrl: './budget-compare.component.scss',
})
export class BudgetCompareComponent {
  readonly project = input.required<ProjectRead>();
  readonly openCategory = input('');

  private readonly router = inject(Router);
  readonly budget = inject(BudgetService);
  readonly expenses = inject(ExpenseService);

  readonly expanded = signal<string | null>(null);

  /** The summary is shared between projects, so one for another project is ignored. */
  readonly summary = computed(() => {
    const summary = this.expenses.summary();
    return summary && (summary.project_id ?? this.project().id) === this.project().id
      ? summary
      : null;
  });

  readonly rows = computed<CompareRow[]>(() => {
    const rows: CompareRow[] = parentFirst(this.budget.categories()).map((category) => ({
      id: category.id,
      name: category.name,
      budgeted: category.budgeted_amount,
      spent: category.spent_amount,
      count: category.expense_count,
      isUncategorised: false,
      isSubcategory: category.parent_id !== null,
    }));

    const uncategorised = this.summary()?.uncategorised_amount ?? 0;
    if (uncategorised > 0) {
      rows.push({
        id: UNCATEGORISED,
        name: 'Uncategorised',
        budgeted: 0,
        spent: uncategorised,
        count: this.summary()?.uncategorised_count ?? 0,
        isUncategorised: true,
      });
    }
    return rows;
  });

  readonly status = computed<RequestStatus>(() => {
    const statuses = [this.budget.status(), this.expenses.status()];
    if (statuses.includes('error')) {
      return 'error';
    }
    return statuses.every((status) => status === 'ready') ? 'ready' : 'loading';
  });

  readonly loadError = computed(() => {
    if (this.budget.status() === 'error') {
      return 'Could not load the budget.';
    }
    return this.expenses.status() === 'error' ? 'Could not load the expenses.' : '';
  });

  readonly budgetedTotal = computed(() => this.summary()?.budgeted_amount ?? 0);
  readonly spentTotal = computed(() => this.summary()?.spent_amount ?? 0);

  readonly totalOverBudget = computed(
    () => this.budgetedTotal() > 0 && this.spentTotal() > this.budgetedTotal(),
  );
  readonly totalRemaining = computed(() => this.budgetedTotal() - this.spentTotal());

  readonly totalUsed = computed(() => {
    const percent = usedPercent(this.budgetedTotal(), this.spentTotal());
    return percent === null ? '—' : `${Math.round(percent)}%`;
  });

  readonly archivedNote = computed(() => {
    const archived = this.summary()?.archived_count ?? 0;
    if (!archived) {
      return '';
    }
    const rows = archived === 1 ? 'archived expense is' : 'archived expenses are';
    return `${archived} ${rows} excluded from the totals.`;
  });

  constructor() {
    queueMicrotask(() => {
      void this.budget.load(this.project().id);
      void this.expenses.load(this.project().id);
    });
    effect(() => {
      const categoryId = this.openCategory();
      if (categoryId) {
        untracked(() => this.expand(categoryId));
      }
    });
  }

  openExpense(expense: ExpenseRead): void {
    void this.router.navigate(['/projects', this.project().id, 'expenses'], {
      queryParams: { expense: expense.id },
    });
  }

  money(minor: number): string {
    const project = this.project();
    return formatMoney(minor, project.currency_code, project.currency_exponent);
  }

  formatAmount(minor: number): string {
    const project = this.project();
    return symbolAmount(minor, project.currency_code, project.currency_exponent);
  }

  toggle(row: CompareRow): void {
    if (this.expanded() === row.id) {
      this.expanded.set(null);
      return;
    }
    this.expand(row.id);
  }

  private expand(categoryId: string): void {
    this.expanded.set(categoryId);
    if (!this.expenses.categoryPage(this.project().id, categoryId)) {
      void this.expenses.loadForCategory(this.project().id, categoryId);
    }
  }

  isOpen(row: CompareRow): boolean {
    return this.expanded() === row.id;
  }

  rowExpenses(row: CompareRow): ExpensePage | undefined {
    return this.expenses.categoryPage(this.project().id, row.id);
  }

  categoryStatus(row: CompareRow): RequestStatus {
    return this.expenses.categoryStatus(this.project().id, row.id);
  }

  async goTo(row: CompareRow, page: number): Promise<void> {
    await this.expenses.loadForCategory(this.project().id, row.id, page);
  }

  isOverBudget(row: CompareRow): boolean {
    return row.budgeted > 0 && row.spent > row.budgeted;
  }

  remaining(row: CompareRow): string {
    return row.budgeted ? this.formatAmount(row.budgeted - row.spent) : '—';
  }

  used(row: CompareRow): string {
    const percent = usedPercent(row.budgeted, row.spent);
    return percent === null ? '—' : `${Math.round(percent)}%`;
  }

  /** Meter fill, capped at the full width once the budget is used up. */
  usedWidth(row: CompareRow): number {
    return Math.min(100, usedPercent(row.budgeted, row.spent) ?? 0);
  }

  tone(row: CompareRow): 'over' | 'near' | '' {
    return usedTone(usedPercent(row.budgeted, row.spent));
  }

  budgetedCell(row: CompareRow): string {
    return row.budgeted ? this.formatAmount(row.budgeted) : '—';
  }

  rowCount(row: CompareRow): string {
    if (!row.count) {
      return 'no expenses';
    }
    return `${row.count} ${row.count === 1 ? 'expense' : 'expenses'}`;
  }

  assignLabel(row: CompareRow): string {
    return `Assign ${row.count} ${row.count === 1 ? 'Expense' : 'Expenses'}`;
  }

  expenseDetail(expense: ExpenseRead): string {
    const parts: string[] = [];
    if (expense.cost_type) {
      parts.push(expense.cost_type);
    }
    if (expense.quantity !== null && expense.unit_rate !== null) {
      parts.push(`${formatNumber(expense.quantity)} × ${this.money(expense.unit_rate)}`);
    }
    return parts.join(' · ');
  }

  formatDate(expense: ExpenseRead): string {
    return formatDay(expense.spent_on);
  }
}
