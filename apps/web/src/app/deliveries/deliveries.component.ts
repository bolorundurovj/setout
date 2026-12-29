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
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import type { DeliveryRead, ProjectRead } from '@setout/api-client';
import { AttachmentParent } from '../attachments/attachment.service';
import { AttachmentsComponent } from '../attachments/attachments.component';
import { ChangeHistoryComponent } from '../changes/change-history.component';
import { formatMoney } from '../budget/money';
import { formatDay, formatStampDay } from '../shared/dates';
import { ToastService } from '../toast.service';
import { ButtonComponent } from '../ui/button.component';
import { DrawerComponent } from '../ui/drawer.component';
import { IconComponent } from '../ui/icon.component';
import { Option, OptionPickerComponent } from '../ui/option-picker.component';
import { PaginationComponent } from '../ui/pagination.component';
import { DeliveryService } from './delivery.service';
import { shortDay } from '../commitments/short-day';
import { PAGE_SIZE } from '../ui/paging';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';

export interface DueTag {
  readonly text: string;
  readonly tone: 'danger' | 'info';
}

@Component({
  selector: 'app-deliveries',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DeleteConfirmDirective,
    AttachmentsComponent,
    ChangeHistoryComponent,
    ButtonComponent,
    DrawerComponent,
    IconComponent,
    NgTemplateOutlet,
    OptionPickerComponent,
    PaginationComponent,
    RouterLink,
  ],
  templateUrl: './deliveries.component.html',
  styleUrl: './deliveries.component.scss',
})
export class DeliveriesComponent {
  readonly project = input.required<ProjectRead>();
  readonly includeArchived = input(false);

  readonly deliveries = inject(DeliveryService);
  private readonly toast = inject(ToastService);

  readonly pageSize = PAGE_SIZE;
  readonly outstandingPage = signal(1);
  readonly receivedPage = signal(1);

  readonly adding = signal(false);
  readonly newExpenseId = signal('');
  readonly newDescription = signal('');
  readonly newExpected = signal('');

  readonly editing = signal<string | null>(null);
  readonly inspecting = signal<string | null>(null);
  readonly editDescription = signal('');
  readonly editExpected = signal('');
  readonly pendingDelete = signal<string | null>(null);
  readonly deleteConfirmationText = signal('');

  readonly outstandingList = computed(() => this.deliveries.outstanding(this.project().id));
  readonly receivedList = computed(() => this.deliveries.received(this.project().id));

  readonly outstandingStatus = computed(() => this.deliveries.outstandingStatus(this.project().id));

  readonly outstandingRows = computed(() => this.outstandingList().rows);
  readonly receivedRows = computed(() => this.receivedList().rows);

  readonly outstandingSummary = computed(() => {
    const list = this.outstandingList();
    const status = this.outstandingStatus();
    if (status === 'error' || (status !== 'ready' && list.total === 0)) {
      return '';
    }
    if (this.includeArchived()) {
      return `${this.money(list.outstandingAmount)} outstanding, excluding archived items.`;
    }
    if (list.total === 0) {
      return 'All paid items have been received.';
    }
    const noun = list.total === 1 ? 'item' : 'items';
    return `${list.total} ${noun} outstanding, ${this.money(list.outstandingAmount)} paid.`;
  });

  /** The delivery the open drawer is about, from either list. */
  readonly drawerDelivery = computed<DeliveryRead | null>(() => {
    const id = this.editing() ?? this.inspecting();
    if (!id) return null;
    const rows = [...this.outstandingRows(), ...this.receivedRows()];
    return rows.find((row) => row.id === id) ?? null;
  });

  readonly drawerParent = computed<AttachmentParent | null>(() => {
    const delivery = this.drawerDelivery();
    return delivery
      ? { attachedTo: 'delivery', id: delivery.id, projectId: this.project().id }
      : null;
  });

  readonly drawerOpen = computed(() => this.adding() || this.drawerDelivery() !== null);

  readonly drawerTitle = computed(() => {
    if (this.adding()) return 'New Delivery';
    if (this.editing()) return 'Edit Delivery';
    return this.drawerDelivery()?.archived_at ? 'Details' : 'Attachments';
  });

  readonly expenseOptions = computed<Option[]>(() => [
    { value: '', label: 'Select an expense' },
    ...this.deliveries.expenseChoices().map((expense) => ({
      value: expense.id,
      label: expense.description,
      detail: `${formatDay(expense.spent_on)} · ${this.money(expense.amount)}`,
    })),
  ]);

  constructor() {
    effect(() => {
      const projectId = this.project().id;
      const archived = this.includeArchived();
      untracked(() => {
        this.closeDrawer();
        this.cancelDelete();
        this.outstandingPage.set(1);
        this.receivedPage.set(1);
        void this.load(projectId, archived);
      });
    });
    effect(() => {
      const ids = this.outstandingRows().map((row) => row.expense_id);
      untracked(() => void this.deliveries.loadExpenseNames(ids));
    });
  }

  async goToOutstanding(page: number): Promise<void> {
    this.outstandingPage.set(page);
    await this.deliveries.loadOutstanding(this.project().id, page, this.includeArchived());
  }

  async goToReceived(page: number): Promise<void> {
    this.receivedPage.set(page);
    await this.deliveries.loadReceived(this.project().id, page, this.includeArchived());
  }

  money(minor: number): string {
    const project = this.project();
    return formatMoney(minor, project.currency_code, project.currency_exponent);
  }

  vendorName(delivery: DeliveryRead): string {
    return delivery.vendor_name ?? 'vendor not recorded';
  }

  paidOn(delivery: DeliveryRead): string {
    return formatDay(delivery.spent_on);
  }

  receivedOn(delivery: DeliveryRead): string {
    if (!delivery.received_at) {
      return '';
    }
    return formatStampDay(delivery.received_at);
  }

  formatExpected(dateStr: string): string {
    return shortDay(dateStr);
  }

  /** The description of the expense that paid for the delivery, once it has loaded. */
  paidWith(delivery: DeliveryRead): string | null {
    return this.deliveries.expenseNames()[delivery.expense_id] ?? null;
  }

  outstandingDetail(delivery: DeliveryRead): string {
    const paid = `Paid ${this.paidOn(delivery)}`;
    return delivery.expected
      ? `${paid} · expected ${this.formatExpected(delivery.expected)}`
      : paid;
  }

  /** Overdue reads in danger colours, a future expected date in info colours. */
  dueTag(delivery: DeliveryRead): DueTag | null {
    if (delivery.archived_at || !delivery.expected) {
      return null;
    }
    const day = this.formatExpected(delivery.expected);
    return delivery.is_overdue
      ? { text: `Overdue, due ${day}`, tone: 'danger' }
      : { text: `Due ${day}`, tone: 'info' };
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  closeDrawer(): void {
    this.cancelAdd();
    this.cancelEdit();
    this.inspecting.set(null);
  }

  openForm(): void {
    this.closeDrawer();
    this.adding.set(true);
    void this.deliveries.loadExpenseChoices(this.project().id);
  }

  cancelAdd(): void {
    this.adding.set(false);
    this.newExpenseId.set('');
    this.newDescription.set('');
    this.newExpected.set('');
  }

  async saveNew(): Promise<void> {
    if (!this.newExpenseId()) {
      return;
    }
    const description = this.newDescription().trim();
    const expected = this.newExpected().trim();
    const created = await this.deliveries.add(this.project().id, {
      expense_id: this.newExpenseId(),
      description: description || null,
      expected: expected || null,
    });
    if (!created) {
      this.toast.show(this.deliveries.error() ?? 'Could not save the delivery.', 'error');
      return;
    }
    this.cancelAdd();
    await this.refresh(true);
    this.toast.show(`${created.description} is outstanding.`);
  }

  startEdit(delivery: DeliveryRead): void {
    this.closeDrawer();
    this.editing.set(delivery.id);
    this.editDescription.set(delivery.description);
    this.editExpected.set(delivery.expected ?? '');
  }

  openFiles(id: string): void {
    this.closeDrawer();
    this.inspecting.set(id);
  }

  cancelEdit(): void {
    this.editing.set(null);
    this.editDescription.set('');
    this.editExpected.set('');
  }

  canSaveEdit(): boolean {
    return this.editDescription().trim().length > 0;
  }

  async saveEdit(delivery: DeliveryRead): Promise<void> {
    if (!this.canSaveEdit()) {
      return;
    }
    const expected = this.editExpected().trim();
    const changed = await this.deliveries.update(delivery.id, {
      description: this.editDescription().trim(),
      expected: expected.length > 0 ? expected : null,
    });
    if (!changed) {
      this.toast.show(this.deliveries.error() ?? 'Could not update the delivery.', 'error');
      return;
    }
    this.cancelEdit();
    this.toast.show(`${changed.description} updated.`);
  }

  async markReceived(delivery: DeliveryRead): Promise<void> {
    await this.deliveries.markReceived(delivery.id);
    await this.refresh(true);
    this.toast.show(`${delivery.description} marked received.`, 'success', {
      action: { label: 'Undo', run: () => void this.markOutstanding(delivery) },
    });
  }

  async markOutstanding(delivery: DeliveryRead): Promise<void> {
    await this.deliveries.markOutstanding(delivery.id);
    await this.refresh(true);
    this.toast.show(`${delivery.description} marked outstanding.`);
  }

  async archive(delivery: DeliveryRead): Promise<void> {
    try {
      await this.deliveries.archive(delivery.id);
    } catch {
      this.toast.show('Could not archive that delivery.', 'error');
      return;
    }
    await this.refresh(true);
    this.toast.show(`${delivery.description} archived. The expense is unchanged.`, 'success', {
      action: { label: 'Undo', run: () => void this.restore(delivery) },
    });
  }

  async restore(delivery: DeliveryRead): Promise<void> {
    const restored = await this.deliveries.restore(delivery.id);
    if (!restored) {
      this.toast.show(this.deliveries.error() ?? 'Could not restore that delivery.', 'error');
      return;
    }
    await this.refresh(true);
    this.toast.show(`${restored.description} restored.`);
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

  async deletePermanently(delivery: DeliveryRead): Promise<void> {
    if (!this.canConfirmDelete()) {
      return;
    }
    await this.deliveries.delete(delivery.id);
    this.cancelDelete();
    await this.refresh(true);
    this.toast.show(`${delivery.description} deleted permanently.`);
  }

  private refresh(quiet = false): Promise<void> {
    return this.load(this.project().id, this.includeArchived(), quiet);
  }

  private async load(projectId: string, includeArchived: boolean, quiet = false): Promise<void> {
    await Promise.all([
      this.deliveries.loadOutstanding(projectId, this.outstandingPage(), includeArchived, quiet),
      this.deliveries.loadReceived(projectId, this.receivedPage(), includeArchived, quiet),
    ]);
  }
}
