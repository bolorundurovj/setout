import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AgreementRead, DeliveryRead, PersonBalance, ProjectRead } from '@setout/api-client';
import { AgreementService } from '../agreements/agreement.service';
import { BudgetCompareComponent } from '../compare/budget-compare.component';
import { symbolAmount } from '../compare/amounts';
import { DeliveryService } from '../deliveries/delivery.service';
import { ExpenseService } from '../expenses/expense.service';
import { calendarDay, monthLabel } from '../shared/dates';
import { ToastService } from '../toast.service';

const DUE_IN_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const DUE_WITH_YEAR = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** A due date as '2 Jan', with the year only when it is not this year. */
function dueDay(value: string): string {
  const day = calendarDay(value);
  return (day.getFullYear() === new Date().getFullYear() ? DUE_IN_YEAR : DUE_WITH_YEAR).format(day);
}

/** Rows of each kind shown in the Commitments card; View All opens the rest. */
const COMMITMENT_ROWS = 3;

/** Categories with their own colour in the monthly chart; the rest are grouped as Other. */
const CHART_SERIES = 4;

export const OTHER_SERIES = 'other';
export const UNCATEGORISED_SERIES = 'uncategorised';

export interface ChartSeries {
  key: string;
  name: string;
  slot: string;
}

export interface ChartPart extends ChartSeries {
  amount: number;
  width: number;
}

export interface ChartMonth {
  month: string;
  label: string;
  amount: number;
  barWidth: number;
  parts: ChartPart[];
  description: string;
}

@Component({
  selector: 'app-project-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BudgetCompareComponent, RouterLink],
  templateUrl: './project-dashboard.component.html',
  styleUrl: './project-dashboard.component.scss',
})
export class ProjectDashboardComponent {
  readonly project = input.required<ProjectRead>();
  readonly openCategory = input('');

  readonly expenses = inject(ExpenseService);
  readonly agreements = inject(AgreementService);
  readonly deliveries = inject(DeliveryService);
  private readonly toast = inject(ToastService);

  readonly openAgreements = computed(() =>
    this.agreements
      .agreements()
      .filter((agreement) => agreement.balance_amount > 0 && !agreement.archived_at),
  );

  readonly visibleAgreements = computed(() => this.openAgreements().slice(0, COMMITMENT_ROWS));

  /** Advances still held, and people owed for spending beyond their advance. */
  readonly openBalances = computed(() =>
    this.agreements.balances().filter((balance) => balance.balance_amount !== 0),
  );

  readonly visibleBalances = computed(() => this.openBalances().slice(0, COMMITMENT_ROWS));

  readonly outstanding = computed(() =>
    this.deliveries
      .outstanding(this.project().id)
      .rows.filter((delivery) => !delivery.received_at && !delivery.archived_at),
  );

  readonly visibleDeliveries = computed(() => this.outstanding().slice(0, COMMITMENT_ROWS));

  readonly hasCommitments = computed(
    () =>
      this.visibleAgreements().length > 0 ||
      this.visibleBalances().length > 0 ||
      this.visibleDeliveries().length > 0,
  );

  readonly commitmentsStatus = computed(() => {
    const statuses = [
      this.agreements.status(),
      this.agreements.balancesStatus(),
      this.deliveries.outstandingStatus(this.project().id),
    ];
    if (statuses.includes('error')) {
      return 'error';
    }
    return statuses.every((status) => status === 'ready') ? 'ready' : 'loading';
  });

  readonly hiddenCommitments = computed(() => {
    const agreements = this.openAgreements().length - this.visibleAgreements().length;
    const balances = this.openBalances().length - this.visibleBalances().length;
    const deliveries = Math.max(
      0,
      this.deliveries.outstanding(this.project().id).total - this.visibleDeliveries().length,
    );
    return agreements + balances + deliveries;
  });

  /** The months payload is shared between projects, so one for another project is ignored. */
  private readonly months = computed(() => {
    const months = this.expenses.months();
    return months && (months.project_id ?? this.project().id) === this.project().id ? months : null;
  });

  readonly monthsStatus = computed(() => this.expenses.monthsStatus());

  /** The largest categories over the whole project keep one colour in every month. */
  readonly series = computed<ChartSeries[]>(() => {
    const totals = new Map<string, { name: string; amount: number }>();
    let hasUncategorised = false;
    for (const month of this.months()?.months ?? []) {
      for (const part of month.categories) {
        if (!part.category_id) {
          hasUncategorised = true;
          continue;
        }
        const current = totals.get(part.category_id) ?? { name: part.name, amount: 0 };
        current.amount += part.amount;
        totals.set(part.category_id, current);
      }
    }
    const ranked = [...totals.entries()].sort((a, b) => b[1].amount - a[1].amount);
    const series: ChartSeries[] = ranked
      .slice(0, CHART_SERIES)
      .map(([key, total], index) => ({ key, name: total.name, slot: `series-${index + 1}` }));
    if (ranked.length > CHART_SERIES) {
      series.push({ key: OTHER_SERIES, name: 'Other', slot: 'series-other' });
    }
    if (hasUncategorised) {
      series.push({
        key: UNCATEGORISED_SERIES,
        name: 'Uncategorised',
        slot: 'series-uncategorised',
      });
    }
    return series;
  });

  readonly chart = computed<ChartMonth[]>(() => {
    const months = this.months()?.months ?? [];
    const series = this.series();
    const named = new Set(series.map((entry) => entry.key));
    const highest = Math.max(1, ...months.map((month) => month.amount));
    return months.map((month) => {
      const amounts = new Map<string, number>();
      for (const part of month.categories) {
        let key = OTHER_SERIES;
        if (!part.category_id) {
          key = UNCATEGORISED_SERIES;
        } else if (named.has(part.category_id)) {
          key = part.category_id;
        }
        amounts.set(key, (amounts.get(key) ?? 0) + part.amount);
      }
      const parts: ChartPart[] = series
        .filter((entry) => (amounts.get(entry.key) ?? 0) > 0)
        .map((entry) => {
          const amount = amounts.get(entry.key) ?? 0;
          return { ...entry, amount, width: month.amount ? (amount / month.amount) * 100 : 0 };
        });
      const label = monthLabel(month.month);
      const breakdown = parts.map((part) => `${part.name} ${this.money(part.amount)}`).join(', ');
      return {
        month: month.month,
        label,
        amount: month.amount,
        barWidth: (month.amount / highest) * 100,
        parts,
        description: `${label}, ${this.money(month.amount)}: ${breakdown}`,
      };
    });
  });

  constructor() {
    queueMicrotask(() => {
      const id = this.project().id;
      void this.expenses.loadMonths(id);
      void this.loadAgreements(id);
      void this.agreements.loadBalances(id);
      void this.deliveries.loadOutstanding(id);
    });
  }

  private async loadAgreements(projectId: string): Promise<void> {
    await this.agreements.load(projectId);
    if (this.openAgreements().length > 0) {
      await this.agreements.loadAgreementExpenses(projectId);
    }
  }

  money(minor: number): string {
    const project = this.project();
    return symbolAmount(minor, project.currency_code, project.currency_exponent);
  }

  paidPercent(agreement: AgreementRead): number {
    return agreement.agreed_amount > 0
      ? Math.min(100, (agreement.paid_amount / agreement.agreed_amount) * 100)
      : 0;
  }

  paidNote(agreement: AgreementRead): string {
    const paid = `${this.money(agreement.paid_amount)} of ${this.money(agreement.agreed_amount)} paid`;
    const payments = this.agreements.agreementExpenses()[agreement.id]?.length;
    if (!payments) {
      return paid;
    }
    return `${paid} in ${payments} ${payments === 1 ? 'payment' : 'payments'}`;
  }

  balanceFigure(balance: PersonBalance): string {
    return balance.balance_amount < 0
      ? `${this.money(-balance.balance_amount)} owed`
      : `${this.money(balance.balance_amount)} held`;
  }

  spentPercent(balance: PersonBalance): number {
    return balance.advanced_amount > 0
      ? Math.min(100, (balance.spent_amount / balance.advanced_amount) * 100)
      : 100;
  }

  balanceNote(balance: PersonBalance): string {
    const spent = `${this.money(balance.spent_amount)} of ${this.money(balance.advanced_amount)}`;
    return balance.balance_amount < 0
      ? `${spent} spent; the rest is not yet reimbursed`
      : `${spent} spent on site`;
  }

  deliveryNote(delivery: DeliveryRead): string {
    const vendor = delivery.vendor_name ?? 'Vendor not recorded';
    if (!delivery.expected) {
      return vendor;
    }
    const day = dueDay(delivery.expected);
    return delivery.is_overdue ? `${vendor} · was due ${day}` : `${vendor} · due ${day}`;
  }

  async markReceived(delivery: DeliveryRead): Promise<void> {
    const projectId = this.project().id;
    try {
      await this.deliveries.markReceived(delivery.id);
    } catch {
      this.toast.show(`Could not mark ${delivery.description} received.`, 'error');
      return;
    }
    await this.deliveries.loadOutstanding(projectId, 1, false, true);
    this.toast.show(`${delivery.description} marked received.`, 'success', {
      action: { label: 'Undo', run: () => void this.undoReceived(projectId, delivery) },
    });
  }

  private async undoReceived(projectId: string, delivery: DeliveryRead): Promise<void> {
    try {
      await this.deliveries.markOutstanding(delivery.id);
    } catch {
      this.toast.show(`Could not mark ${delivery.description} outstanding.`, 'error');
      return;
    }
    await this.deliveries.loadOutstanding(projectId, 1, false, true);
    this.toast.show(`${delivery.description} marked outstanding.`);
  }
}
