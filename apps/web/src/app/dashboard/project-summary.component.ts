import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ProjectRead } from '@setout/api-client';
import { BudgetService } from '../budget/budget.service';
import { formatNumber } from '../budget/money';
import { symbolAmount, usedPercent } from '../compare/amounts';
import { ExpenseService } from '../expenses/expense.service';
import { parseTimestamp } from '../shared/dates';
import { budgetBar } from '../ui/budget-bar';

const SET_IN_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const SET_WITH_YEAR = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

@Component({
  selector: 'app-project-summary',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './project-summary.component.html',
  styleUrl: './project-summary.component.scss',
})
export class ProjectSummaryComponent {
  readonly project = input.required<ProjectRead>();

  private readonly expenses = inject(ExpenseService);
  private readonly budget = inject(BudgetService);

  /** The summary is shared between projects, so one for another project is ignored. */
  readonly summary = computed(() => {
    const summary = this.expenses.summary();
    return summary && (summary.project_id ?? this.project().id) === this.project().id
      ? summary
      : null;
  });

  readonly failed = computed(() => !this.summary() && this.expenses.status() === 'error');

  readonly budgeted = computed(() => this.summary()?.budgeted_amount ?? 0);
  readonly spent = computed(() => this.summary()?.spent_amount ?? 0);
  readonly uncategorised = computed(() => this.summary()?.uncategorised_amount ?? 0);

  readonly hasBudget = computed(() => this.budgeted() > 0);
  readonly isOverBudget = computed(() => this.hasBudget() && this.spent() > this.budgeted());

  readonly varianceLabel = computed(() => (this.isOverBudget() ? 'Over Budget' : 'Left'));
  readonly varianceAmount = computed(() =>
    this.hasBudget() ? Math.abs(this.budgeted() - this.spent()) : null,
  );

  readonly bar = computed(() => budgetBar(this.budgeted(), this.spent()));

  readonly usedNote = computed(() => {
    const percent = usedPercent(this.budgeted(), this.spent());
    return percent === null ? 'No budget set yet.' : `${formatNumber(percent, 1)}% of budget used`;
  });

  readonly meterLabel = computed(() => {
    const percent = usedPercent(this.budgeted(), this.spent());
    return percent === null ? 'No budget set' : `${formatNumber(percent, 1)}% of budget used`;
  });

  /** When the budget took its current amounts: the latest amount set on any budget item. */
  readonly budgetSetNote = computed(() => {
    const budget = this.budget.budget();
    if (!budget || budget.project_id !== this.project().id || !this.hasBudget()) {
      return '';
    }
    const stamps = Object.values(budget.item_summaries ?? {}).map((summary) =>
      parseTimestamp(summary.set_at),
    );
    if (stamps.length === 0) {
      return '';
    }
    const latest = new Date(Math.max(...stamps.map((stamp) => stamp.getTime())));
    const format = latest.getFullYear() === new Date().getFullYear() ? SET_IN_YEAR : SET_WITH_YEAR;
    return `Budget set ${format.format(latest)}`;
  });

  money(minor: number): string {
    const project = this.project();
    return symbolAmount(minor, project.currency_code, project.currency_exponent);
  }
}
