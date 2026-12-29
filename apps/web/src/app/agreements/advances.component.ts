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
import { RouterLink } from '@angular/router';
import type { AdvanceRead, PersonBalance, ProjectRead } from '@setout/api-client';
import { formatAmountInput, formatMoney, moneyInputHint, parseMoney } from '../budget/money';
import { PersonService } from '../people/person.service';
import { ToastService } from '../toast.service';
import { ButtonComponent } from '../ui/button.component';
import { currencySymbol } from '../ui/currency-pill.component';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { DrawerComponent } from '../ui/drawer.component';
import { IconComponent } from '../ui/icon.component';
import { MoneyHintComponent } from '../ui/money-hint.component';
import { Option, OptionPickerComponent } from '../ui/option-picker.component';
import { PaginationComponent } from '../ui/pagination.component';
import { AgreementService } from './agreement.service';
import { shortDay } from '../commitments/short-day';
import { counted } from '../ui/count.pipe';
import { PAGE_SIZE } from '../ui/paging';

@Component({
  selector: 'app-advances',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    DeleteConfirmDirective,
    DrawerComponent,
    IconComponent,
    MoneyHintComponent,
    OptionPickerComponent,
    PaginationComponent,
    RouterLink,
  ],
  templateUrl: './advances.component.html',
  styleUrl: './advances.component.scss',
})
export class AdvancesComponent {
  readonly project = input.required<ProjectRead>();
  readonly includeArchived = input(false);

  readonly agreements = inject(AgreementService);
  readonly people = inject(PersonService);
  private readonly toast = inject(ToastService);

  readonly addingAdvance = signal(false);
  readonly personId = signal('');
  readonly advanceAmount = signal('');
  readonly editingAdvance = signal<AdvanceRead | null>(null);
  readonly editAdvanceAmount = signal('');
  readonly pendingDelete = signal<string | null>(null);
  readonly deleteConfirmationText = signal('');
  readonly balancePage = signal(1);
  readonly pageSize = PAGE_SIZE;

  readonly symbol = computed(() => currencySymbol(this.project().currency_code));

  readonly personOptions = computed<Option[]>(() => [
    { value: '', label: 'Select a person' },
    ...this.people
      .choices()
      .map((person) => ({ value: person.id, label: person.name, detail: person.role })),
  ]);

  /** Active advances grouped by person, so each balance card lists what was given. */
  private readonly activeByPerson = computed(() => {
    const groups: Record<string, AdvanceRead[]> = {};
    for (const advance of this.agreements.advances()) {
      if (!advance.archived_at) {
        (groups[advance.person_id] ??= []).push(advance);
      }
    }
    return groups;
  });

  readonly archivedAdvances = computed(() =>
    this.agreements.advances().filter((advance) => advance.archived_at),
  );

  readonly drawerOpen = computed(() => this.addingAdvance() || this.editingAdvance() !== null);

  constructor() {
    effect(() => {
      const projectId = this.project().id;
      const archived = this.includeArchived();
      untracked(() => {
        this.closeDrawer();
        this.cancelDelete();
        void this.agreements.loadAdvances(projectId, archived);
        void this.agreements.loadBalances(projectId, this.balancePage());
      });
    });
    queueMicrotask(() => void this.people.loadChoices());
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  money(minor: number): string {
    const project = this.project();
    return formatMoney(minor, project.currency_code, project.currency_exponent);
  }

  formatDate(value: string): string {
    return shortDay(value);
  }

  amountInvalid(value: string): boolean {
    const project = this.project();
    return moneyInputHint(value, project.currency_code, project.currency_exponent)?.valid === false;
  }

  advancesFor(personId: string): AdvanceRead[] {
    return this.activeByPerson()[personId] ?? [];
  }

  /** A positive balance is unspent money the person holds; a negative balance is owed to them. */
  heldLabel(balance: PersonBalance): string {
    return balance.balance_amount >= 0 ? 'still held' : 'owed to them';
  }

  spentPercent(balance: PersonBalance): number {
    if (balance.advanced_amount <= 0) {
      return balance.spent_amount > 0 ? 100 : 0;
    }
    return Math.min(100, (balance.spent_amount / balance.advanced_amount) * 100);
  }

  givenSummary(balance: PersonBalance): string {
    const given = this.advancesFor(balance.person_id);
    const paid = this.agreements.paidCounts()[balance.person_id];
    const source = given.length > 1 ? 'them' : 'it';
    const suffix = paid ? ` · ${counted(paid, 'expense')} paid from ${source}` : '';
    if (given.length === 1) {
      return `Given ${this.formatDate(given[0].given_on)}${suffix}`;
    }
    if (given.length > 1) {
      return `${given.length} advances, ${this.money(balance.advanced_amount)} in all${suffix}`;
    }
    return balance.advanced_amount > 0 ? `Advance given${suffix}` : 'Paid from their own pocket';
  }

  async goToBalancePage(page: number): Promise<void> {
    this.balancePage.set(page);
    await this.agreements.loadBalances(this.project().id, page);
  }

  closeDrawer(): void {
    this.addingAdvance.set(false);
    this.advanceAmount.set('');
    this.cancelEditAdvance();
  }

  openForm(): void {
    this.closeDrawer();
    this.addingAdvance.set(true);
  }

  canSaveAdvance(): boolean {
    const amount = parseMoney(this.advanceAmount(), this.project().currency_exponent);
    return this.personId().length > 0 && amount !== null && amount > 0;
  }

  async saveAdvance(): Promise<void> {
    const amount = parseMoney(this.advanceAmount(), this.project().currency_exponent);
    if (!this.canSaveAdvance() || amount === null) {
      return;
    }
    const created = await this.agreements.createAdvance(this.project().id, {
      person_id: this.personId(),
      amount,
    });
    if (created) {
      this.toast.show(`Advance of ${this.money(amount)} recorded for ${created.person_name}.`);
      this.advanceAmount.set('');
      this.addingAdvance.set(false);
    } else {
      this.toast.show(this.agreements.error() ?? 'Could not save the advance.', 'error');
    }
  }

  startEditAdvance(advance: AdvanceRead): void {
    this.closeDrawer();
    this.editingAdvance.set(advance);
    this.editAdvanceAmount.set(formatAmountInput(advance.amount, this.project().currency_exponent));
  }

  cancelEditAdvance(): void {
    this.editingAdvance.set(null);
  }

  canSaveEditAdvance(): boolean {
    const amount = parseMoney(this.editAdvanceAmount(), this.project().currency_exponent);
    return amount !== null && amount > 0;
  }

  async saveEditAdvance(advance: AdvanceRead): Promise<void> {
    const amount = parseMoney(this.editAdvanceAmount(), this.project().currency_exponent);
    if (amount === null || amount <= 0) {
      return;
    }
    const changed = await this.agreements.editAdvance(this.project().id, advance.id, { amount });
    if (!changed) {
      this.toast.show(this.agreements.error() ?? 'Could not update the advance.', 'error');
      return;
    }
    this.cancelEditAdvance();
    this.toast.show(`Advance to ${changed.person_name} updated to ${this.money(changed.amount)}.`);
  }

  async archiveAdvance(advance: AdvanceRead): Promise<void> {
    try {
      await this.agreements.archiveAdvance(this.project().id, advance.id);
    } catch {
      this.toast.show('Could not archive that advance.', 'error');
      return;
    }
    this.toast.show(`Advance to ${advance.person_name} archived.`, 'success', {
      action: { label: 'Undo', run: () => void this.restoreAdvance(advance.id) },
    });
  }

  async restoreAdvance(advanceId: string): Promise<void> {
    const restored = await this.agreements.restoreAdvance(this.project().id, advanceId);
    if (!restored) {
      this.toast.show(this.agreements.error() ?? 'Could not restore that advance.', 'error');
      return;
    }
    this.toast.show(`Advance to ${restored.person_name} restored.`);
  }

  requestDelete(id: string): void {
    this.pendingDelete.set(id);
    this.deleteConfirmationText.set('');
  }

  cancelDelete(): void {
    this.pendingDelete.set(null);
    this.deleteConfirmationText.set('');
  }

  canConfirmDelete(): boolean {
    return isDeleteConfirmed(this.deleteConfirmationText());
  }

  async deleteAdvancePermanently(advance: AdvanceRead): Promise<void> {
    if (!this.canConfirmDelete()) {
      return;
    }
    await this.agreements.deleteAdvance(this.project().id, advance.id);
    this.cancelDelete();
    this.toast.show(`Advance to ${advance.person_name} deleted permanently.`);
  }
}
