import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import type {
  PersonExpenseSummary,
  PersonProjectExpenseSummary,
  PersonRead,
} from '@setout/api-client';
import { formatMoney } from '../budget/money';
import { ChangeHistoryComponent } from '../changes/change-history.component';
import type { ChangeTarget } from '../changes/change.service';
import { ToastService } from '../toast.service';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { DrawerComponent } from '../ui/drawer.component';
import { IconComponent } from '../ui/icon.component';
import { PaginationComponent } from '../ui/pagination.component';
import { PAGE_SIZE, pageOf } from '../ui/paging';
import {
  type CurrencyFigure,
  type RecordExpense,
  byCurrency,
  expenseMoney,
  figureMoney,
  shortDay,
} from '../vendors/record-expenses';
import { type PersonAdvance, PersonService, type PersonProjectBalance } from './person.service';

interface AdvanceStat {
  suffix: string;
  advanced: CurrencyFigure;
  spent: CurrencyFigure;
  balance: CurrencyFigure;
}

@Component({
  selector: 'app-person-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ChangeHistoryComponent,
    DeleteConfirmDirective,
    DrawerComponent,
    IconComponent,
    PaginationComponent,
    RouterLink,
  ],
  templateUrl: './person-detail.component.html',
  styleUrl: './person-detail.component.scss',
})
export class PersonDetailComponent {
  private readonly personService = inject(PersonService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  private readonly title = inject(Title);

  readonly id = input.required<string>();

  readonly person = signal<PersonRead | null>(null);
  readonly expenseSummary = signal<PersonExpenseSummary | null>(null);
  readonly loading = signal(true);
  readonly pendingDelete = signal(false);
  readonly deleteConfirmationText = signal('');
  readonly historyOpen = signal(false);
  readonly balances = signal<PersonProjectBalance[] | null>([]);
  readonly expenses = signal<RecordExpense[] | null>([]);
  readonly advances = signal<PersonAdvance[] | null>([]);
  readonly expensePage = signal(1);
  readonly advancePage = signal(1);
  readonly pageSize = PAGE_SIZE;
  readonly advanceRows = computed(() => this.balances() ?? []);
  readonly openBalances = computed(() =>
    this.advanceRows().filter((row) => row.balance_amount !== 0),
  );
  readonly pagedExpenses = computed(() => pageOf(this.expenses() ?? [], this.expensePage()));
  readonly pagedAdvances = computed(() => pageOf(this.advances() ?? [], this.advancePage()));
  readonly projectNames = computed(() => {
    const names = new Map<string, string>();
    for (const row of this.expenseSummary()?.projects ?? []) {
      names.set(row.project_id, row.project_name);
    }
    for (const row of this.advanceRows()) {
      names.set(row.project_id, row.project_name);
    }
    return [...names.values()].join(', ');
  });
  /** One group of advance figures per currency; amounts in different currencies are never added. */
  readonly advanceStats = computed<AdvanceStat[]>(() => {
    const rows = this.advanceRows();
    const codes = [...new Set(rows.map((row) => row.currency_code))];
    return codes.map((code) => {
      const inCode = rows.filter((row) => row.currency_code === code);
      const figure = (pick: (row: PersonProjectBalance) => number): CurrencyFigure => ({
        currency_code: code,
        currency_exponent: inCode[0].currency_exponent,
        amount: inCode.reduce((sum, row) => sum + pick(row), 0),
      });
      return {
        suffix: codes.length > 1 ? `, ${code}` : '',
        advanced: figure((row) => row.advanced_amount),
        spent: figure((row) => row.spent_amount),
        balance: figure((row) => row.balance_amount),
      };
    });
  });
  readonly paidStats = computed(() => {
    const figures = byCurrency(
      (this.expenseSummary()?.projects ?? []).map((row) => ({
        currency_code: row.currency_code,
        currency_exponent: row.currency_exponent,
        amount: row.spent_amount,
      })),
    );
    return figures.map((figure) => ({
      label: figures.length > 1 ? `Paid, ${figure.currency_code}` : 'Paid',
      figure,
    }));
  });
  /** True when some expenses sit on archived projects, which cannot be listed. */
  readonly hasUnlistedExpenses = computed(() => {
    const listed = new Set((this.expenses() ?? []).map((row) => row.project_id));
    return (this.expenseSummary()?.projects ?? []).some(
      (row) => row.expense_count > 0 && !listed.has(row.project_id),
    );
  });
  readonly historyTarget = computed<ChangeTarget>(() => ({ entity: 'person', id: this.id() }));

  constructor() {
    effect(() => {
      this.id();
      void this.load();
    });
    effect(() => {
      const person = this.person();
      if (person) {
        this.title.setTitle(`${person.name} · Setout`);
      }
    });
  }

  async load(): Promise<void> {
    const [person, expenseSummary, activity] = await Promise.all([
      this.personService.get(this.id()),
      this.personService.expenseSummary(this.id()),
      this.personService.activity(this.id()),
    ]);
    this.person.set(person);
    this.expenseSummary.set(expenseSummary);
    this.balances.set(activity.balances);
    this.expenses.set(activity.expenses);
    this.advances.set(activity.advances);
    this.loading.set(false);
  }

  formatSpent(row: PersonProjectExpenseSummary): string {
    return formatMoney(row.spent_amount, row.currency_code, row.currency_exponent);
  }

  subtitle(person: PersonRead): string {
    const parts = [];
    if (person.role) {
      parts.push(person.role);
    }
    const names = this.projectNames();
    parts.push(names ? `Spends on your behalf on ${names}` : 'No expenses yet');
    if (person.archived_at) {
      parts.push('Archived');
    }
    return parts.join(' · ');
  }

  money(figure: CurrencyFigure): string {
    return figureMoney(figure);
  }

  absoluteMoney(figure: CurrencyFigure): string {
    return figureMoney({ ...figure, amount: Math.abs(figure.amount) });
  }

  expenseMoney(row: RecordExpense): string {
    return expenseMoney(row);
  }

  advanceMoney(row: PersonAdvance): string {
    return formatMoney(row.amount, row.currency_code, row.currency_exponent);
  }

  day(value: string): string {
    return shortDay(value);
  }

  figureLabel(amount: number): string {
    if (amount > 0) {
      return 'Still Held';
    }
    return amount < 0 ? 'Owed to Them' : 'Settled';
  }

  edit(): void {
    void this.router.navigate(['/people', this.id(), 'edit']);
  }

  telOf(phone: string): string {
    return phone.replace(/[^\d+]/g, '');
  }

  async archive(): Promise<void> {
    const personId = this.id();
    await this.personService.archive(personId);
    await this.load();
    this.toast.show('Person archived.', 'success', {
      action: { label: 'Undo', run: () => void this.undoArchive(personId) },
    });
  }

  private async undoArchive(personId: string): Promise<void> {
    await this.personService.restore(personId);
    if (personId === this.id()) {
      await this.load();
    }
    this.toast.show('Person restored.');
  }

  async restore(): Promise<void> {
    await this.personService.restore(this.id());
    await this.load();
    this.toast.show('Person restored.');
  }

  requestDelete(): void {
    this.pendingDelete.set(true);
    this.deleteConfirmationText.set('');
  }

  cancelDelete(): void {
    this.pendingDelete.set(false);
    this.deleteConfirmationText.set('');
  }

  canConfirmDelete(): boolean {
    return isDeleteConfirmed(this.deleteConfirmationText());
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  async deletePermanently(): Promise<void> {
    if (!this.canConfirmDelete()) {
      return;
    }
    await this.personService.delete(this.id());
    this.toast.show('Person deleted permanently.');
    void this.router.navigate(['/people']);
  }
}
