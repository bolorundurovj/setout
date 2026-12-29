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
import type { AgreementRead, ExpenseRead, ProjectRead } from '@setout/api-client';
import { AttachmentParent } from '../attachments/attachment.service';
import { AttachmentsComponent } from '../attachments/attachments.component';
import { ChangeHistoryComponent } from '../changes/change-history.component';
import { formatAmountInput, formatMoney, moneyInputHint, parseMoney } from '../budget/money';
import { ExpenseService } from '../expenses/expense.service';
import { ToastService } from '../toast.service';
import { ButtonComponent } from '../ui/button.component';
import { DrawerComponent } from '../ui/drawer.component';
import { IconComponent } from '../ui/icon.component';
import { InfiniteScrollDirective } from '../ui/infinite-scroll.directive';
import { MoneyHintComponent } from '../ui/money-hint.component';
import { Option, OptionPickerComponent } from '../ui/option-picker.component';
import { isoDay } from '../shared/dates';
import { shortDay } from '../commitments/short-day';
import { currencySymbol } from '../ui/currency-pill.component';
import { VendorService } from '../vendors/vendor.service';
import { AgreementService } from './agreement.service';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { CountPipe } from '../ui/count.pipe';

@Component({
  selector: 'app-agreements',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CountPipe,
    DeleteConfirmDirective,
    AttachmentsComponent,
    ChangeHistoryComponent,
    ButtonComponent,
    DrawerComponent,
    IconComponent,
    InfiniteScrollDirective,
    MoneyHintComponent,
    OptionPickerComponent,
    RouterLink,
  ],
  templateUrl: './agreements.component.html',
  styleUrl: './agreements.component.scss',
})
export class AgreementsComponent {
  readonly project = input.required<ProjectRead>();
  readonly includeArchived = input(false);

  readonly agreements = inject(AgreementService);
  readonly vendors = inject(VendorService);
  readonly expenses = inject(ExpenseService);
  private readonly toast = inject(ToastService);

  readonly adding = signal(false);
  readonly pendingDelete = signal<string | null>(null);
  readonly deleteConfirmationText = signal('');
  readonly expenseAgreementId = signal<string | null>(null);
  readonly editing = signal<string | null>(null);
  readonly inspecting = signal<string | null>(null);
  readonly editDescription = signal('');
  readonly editAgreed = signal('');
  readonly expenseAmount = signal('');
  readonly expenseDate = signal(isoDay());
  readonly vendorId = signal('');
  readonly description = signal('');
  readonly agreedAmount = signal('');

  readonly symbol = computed(() => currencySymbol(this.project().currency_code));

  /** The agreement the open drawer is about: being edited, inspected or paid. */
  readonly drawerAgreement = computed<AgreementRead | null>(() => {
    const id = this.editing() ?? this.inspecting() ?? this.expenseAgreementId();
    return id ? (this.agreements.agreements().find((row) => row.id === id) ?? null) : null;
  });

  readonly drawerOpen = computed(() => this.adding() || this.drawerAgreement() !== null);

  readonly drawerTitle = computed(() => {
    if (this.adding()) return 'New Agreement';
    if (this.editing()) return 'Edit Agreement';
    if (this.expenseAgreementId()) return 'Record Payment';
    return 'Attachments';
  });

  readonly drawerSubtitle = computed(() => {
    const agreement = this.drawerAgreement();
    return agreement ? `${agreement.vendor_name} · ${agreement.description}` : this.project().name;
  });

  readonly drawerParent = computed<AttachmentParent | null>(() => {
    const agreement = this.drawerAgreement();
    return agreement && !this.expenseAgreementId()
      ? { attachedTo: 'agreement', id: agreement.id, projectId: this.project().id }
      : null;
  });

  readonly vendorOptions = computed<Option[]>(() => [
    { value: '', label: 'Select a vendor' },
    ...this.vendors
      .choices()
      .map((vendor) => ({ value: vendor.id, label: vendor.name, detail: vendor.trade })),
  ]);

  constructor() {
    effect(() => {
      const projectId = this.project().id;
      const archived = this.includeArchived();
      untracked(() => {
        this.closeDrawer();
        this.cancelDelete();
        void this.agreements.loadAll(projectId, archived);
      });
    });
    queueMicrotask(() => void this.vendors.loadChoices());
  }

  async loadMore(): Promise<void> {
    await this.agreements.loadMore(this.project().id);
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  expensesFor(agreementId: string): ExpenseRead[] {
    return this.agreements.agreementExpenses()[agreementId] ?? [];
  }

  formatDate(value: string): string {
    return shortDay(value);
  }

  /** The category the agreement's payments share, if they all share one. */
  categoryOf(agreementId: string): string | null {
    const ids = new Set(this.expensesFor(agreementId).map((expense) => expense.category_id));
    if (ids.size !== 1) return null;
    const [id] = ids;
    return id ? (this.agreements.categoryNames().get(id) ?? null) : null;
  }

  money(minor: number): string {
    const project = this.project();
    return formatMoney(minor, project.currency_code, project.currency_exponent);
  }

  amountInvalid(value: string): boolean {
    const project = this.project();
    return moneyInputHint(value, project.currency_code, project.currency_exponent)?.valid === false;
  }

  paidPercent(agreement: AgreementRead): number {
    if (!agreement.agreed_amount) {
      return 0;
    }
    return Math.min(100, (agreement.paid_amount / agreement.agreed_amount) * 100);
  }

  paidLabel(agreement: AgreementRead): string {
    return `${Math.round(this.paidPercent(agreement))}% of the agreed amount paid`;
  }

  settled(agreement: AgreementRead): boolean {
    return agreement.balance_amount === 0;
  }

  overpaid(agreement: AgreementRead): boolean {
    return agreement.balance_amount < 0;
  }

  closeDrawer(): void {
    this.cancel();
    this.cancelEdit();
    this.cancelExpense();
    this.inspecting.set(null);
  }

  openForm(): void {
    this.closeDrawer();
    this.adding.set(true);
  }

  cancel(): void {
    this.adding.set(false);
    this.description.set('');
    this.agreedAmount.set('');
  }

  canSave(): boolean {
    const agreed = parseMoney(this.agreedAmount(), this.project().currency_exponent);
    return (
      this.vendorId().length > 0 &&
      this.description().trim().length > 0 &&
      agreed !== null &&
      agreed >= 0
    );
  }

  async save(): Promise<void> {
    const agreed = parseMoney(this.agreedAmount(), this.project().currency_exponent);
    if (!this.canSave() || agreed === null) {
      return;
    }
    const created = await this.agreements.create(this.project().id, {
      vendor_id: this.vendorId(),
      description: this.description().trim(),
      agreed_amount: agreed,
    });
    if (created) {
      this.toast.show(
        `Agreement with ${created.vendor_name} saved for ${this.money(created.agreed_amount)}.`,
      );
      this.cancel();
    } else {
      this.toast.show(this.agreements.error() ?? 'Could not save the agreement.', 'error');
    }
  }

  startEdit(agreement: AgreementRead): void {
    this.closeDrawer();
    this.editing.set(agreement.id);
    this.editDescription.set(agreement.description);
    this.editAgreed.set(
      formatAmountInput(agreement.agreed_amount, this.project().currency_exponent),
    );
  }

  cancelEdit(): void {
    this.editing.set(null);
  }

  canSaveEdit(): boolean {
    const agreed = parseMoney(this.editAgreed(), this.project().currency_exponent);
    return this.editDescription().trim().length > 0 && agreed !== null && agreed >= 0;
  }

  async saveEdit(agreement: AgreementRead): Promise<void> {
    const agreed = parseMoney(this.editAgreed(), this.project().currency_exponent);
    if (!this.canSaveEdit() || agreed === null) {
      return;
    }
    const changed = await this.agreements.edit(agreement.id, {
      description: this.editDescription().trim(),
      agreed_amount: agreed,
    });
    if (!changed) {
      this.toast.show(this.agreements.error() ?? 'Could not update the agreement.', 'error');
      return;
    }
    this.cancelEdit();
    this.toast.show(
      `Agreement with ${changed.vendor_name} updated to ${this.money(changed.agreed_amount)}.`,
    );
  }

  openFiles(agreementId: string): void {
    this.closeDrawer();
    this.inspecting.set(agreementId);
  }

  startExpense(agreementId: string): void {
    this.closeDrawer();
    this.expenseAgreementId.set(agreementId);
    this.expenseDate.set(isoDay());
    this.expenseAmount.set('');
  }

  cancelExpense(): void {
    this.expenseAgreementId.set(null);
    this.expenseAmount.set('');
  }

  canSaveExpense(): boolean {
    const amount = parseMoney(this.expenseAmount(), this.project().currency_exponent);
    return !!this.expenseDate() && amount !== null && amount > 0;
  }

  /** Recorded as an expense linked to the agreement, so the server recalculates paid_amount. */
  async saveExpense(agreement: AgreementRead): Promise<void> {
    const amount = parseMoney(this.expenseAmount(), this.project().currency_exponent);
    if (!this.canSaveExpense() || amount === null) {
      return;
    }
    const previous = this.expensesFor(agreement.id)[0];
    const created = await this.expenses.add(this.project().id, {
      description: agreement.description,
      amount,
      agreement_id: agreement.id,
      vendor_id: agreement.vendor_id,
      spent_on: this.expenseDate(),
      category_id: previous?.category_id ?? null,
      cost_type: previous?.cost_type ?? null,
    });
    if (!created) {
      this.toast.show(this.expenses.error() ?? 'Could not save the expense.', 'error');
      return;
    }
    this.cancelExpense();
    await this.agreements.loadAll(this.project().id, this.includeArchived());
    this.toast.show(`Payment of ${this.money(amount)} recorded for ${agreement.vendor_name}.`);
  }

  async archive(agreement: AgreementRead): Promise<void> {
    try {
      await this.agreements.archive(agreement.id);
    } catch {
      this.toast.show('Could not archive that agreement.', 'error');
      return;
    }
    this.toast.show(`Agreement with ${agreement.vendor_name} archived.`, 'success', {
      action: { label: 'Undo', run: () => void this.restore(agreement.id) },
    });
  }

  async restore(agreementId: string): Promise<void> {
    const restored = await this.agreements.restore(agreementId);
    if (!restored) {
      this.toast.show(this.agreements.error() ?? 'Could not restore that agreement.', 'error');
      return;
    }
    if (!this.includeArchived()) {
      await this.agreements.loadAll(this.project().id, false);
    }
    this.toast.show(`Agreement with ${restored.vendor_name} restored.`);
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

  async deletePermanently(agreement: AgreementRead): Promise<void> {
    if (!this.canConfirmDelete()) {
      return;
    }
    await this.agreements.delete(agreement.id);
    this.cancelDelete();
    this.toast.show(`Agreement with ${agreement.vendor_name} deleted permanently.`);
  }
}
