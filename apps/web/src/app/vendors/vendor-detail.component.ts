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
  DeliveryRead,
  VendorAgreement,
  VendorExpenseSummary,
  VendorProjectExpenseSummary,
  VendorRead,
} from '@setout/api-client';
import { formatMoney } from '../budget/money';
import { ChangeHistoryComponent } from '../changes/change-history.component';
import type { ChangeTarget } from '../changes/change.service';
import { DeliveryService } from '../deliveries/delivery.service';
import { ToastService } from '../toast.service';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { IconComponent } from '../ui/icon.component';
import { PaginationComponent } from '../ui/pagination.component';
import { DrawerComponent } from '../ui/drawer.component';
import { PAGE_SIZE, pageOf } from '../ui/paging';
import type { RequestStatus } from '../ui/request-status';
import { type RecordExpense, expenseMoney, shortDay } from './record-expenses';
import { VendorService } from './vendor.service';

@Component({
  selector: 'app-vendor-detail',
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
  templateUrl: './vendor-detail.component.html',
  styleUrl: './vendor-detail.component.scss',
})
export class VendorDetailComponent {
  private readonly vendorService = inject(VendorService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  readonly deliveries = inject(DeliveryService);

  private readonly title = inject(Title);

  readonly id = input.required<string>();

  readonly vendor = signal<VendorRead | null>(null);
  readonly expenseSummary = signal<VendorExpenseSummary | null>(null);
  readonly agreements = signal<VendorAgreement[]>([]);
  readonly agreementsStatus = signal<RequestStatus>('idle');
  readonly deliveryStatus = computed(() => this.deliveries.vendorStatus(this.id()));
  readonly outstandingDeliveries = computed(() => this.deliveries.forVendor(this.id()).rows);
  readonly deliveryTotal = computed(() => this.deliveries.forVendor(this.id()).total);
  readonly deliveryPage = signal(1);
  readonly deliveryPageSize = PAGE_SIZE;
  readonly loading = signal(true);
  readonly pendingDelete = signal(false);
  readonly deleteConfirmationText = signal('');
  readonly historyTarget = computed<ChangeTarget>(() => ({ entity: 'vendor', id: this.id() }));
  readonly historyOpen = signal(false);
  readonly expenses = signal<RecordExpense[] | null>([]);
  readonly projectNames = signal(new Map<string, string>());
  readonly expensePage = signal(1);
  readonly pageSize = PAGE_SIZE;
  readonly pagedExpenses = computed(() => pageOf(this.expenses() ?? [], this.expensePage()));
  /** True when some expenses sit on archived projects, which cannot be listed. */
  readonly hasUnlistedExpenses = computed(() => {
    const listed = new Set((this.expenses() ?? []).map((row) => row.project_id));
    return (this.expenseSummary()?.projects ?? []).some(
      (row) => row.expense_count > 0 && !listed.has(row.project_id),
    );
  });

  readonly notSet = '—';

  private loadSeq = 0;

  constructor() {
    effect(() => {
      this.id();
      this.deliveryPage.set(1);
      void this.load();
      void this.deliveries.loadForVendor(this.id(), 1);
    });
    effect(() => {
      const vendor = this.vendor();
      if (vendor) {
        this.title.setTitle(`${vendor.name} · Setout`);
      }
    });
  }

  async load(): Promise<void> {
    const requestId = ++this.loadSeq;
    const [vendor, expenseSummary, agreements, activity] = await Promise.all([
      this.vendorService.get(this.id()),
      this.vendorService.expenseSummary(this.id()),
      this.vendorService.agreements(this.id()),
      this.vendorService.activity(this.id()),
    ]);
    if (requestId !== this.loadSeq) {
      return;
    }
    this.vendor.set(vendor);
    this.expenseSummary.set(expenseSummary);
    this.agreements.set(agreements ?? []);
    this.agreementsStatus.set(agreements ? 'ready' : 'error');
    this.expenses.set(activity.expenses);
    this.projectNames.set(activity.projectNames);
    this.loading.set(false);
  }

  agreementMoney(row: VendorAgreement, minor: number): string {
    return formatMoney(minor, row.currency_code, row.currency_exponent);
  }

  deliveryLine(delivery: DeliveryRead): string {
    const when = delivery.expected
      ? `Delivery due ${shortDay(delivery.expected)}`
      : `Paid ${shortDay(delivery.spent_on)}, no delivery date`;
    const project = this.projectNames().get(delivery.project_id);
    return project ? `${when} · ${project}` : when;
  }

  expenseMoney(row: RecordExpense): string {
    return expenseMoney(row);
  }

  day(value: string): string {
    return shortDay(value);
  }

  async goToDeliveryPage(page: number): Promise<void> {
    this.deliveryPage.set(page);
    await this.deliveries.loadForVendor(this.id(), page);
  }

  async markReceived(delivery: DeliveryRead): Promise<void> {
    await this.deliveries.markReceived(delivery.id);
    const currentPage = this.deliveryPage();
    await this.deliveries.loadForVendor(this.id(), currentPage, true);
    if (this.outstandingDeliveries().length === 0 && currentPage > 1) {
      await this.goToDeliveryPage(currentPage - 1);
    }
    this.toast.show(`${delivery.description} marked received.`);
  }

  formatSpent(row: VendorProjectExpenseSummary): string {
    return formatMoney(row.spent_amount, row.currency_code, row.currency_exponent);
  }

  isIncomplete(vendor: VendorRead): boolean {
    return !vendor.trade && !vendor.contact_name && !vendor.phone;
  }

  edit(): void {
    void this.router.navigate(['/vendors', this.id(), 'edit']);
  }

  agreementsLabel(): string {
    if (this.agreementsStatus() !== 'ready') {
      return this.notSet;
    }
    const count = this.agreements().length;
    if (count === 0) {
      return 'None';
    }
    return count === 1 ? '1 agreement' : `${count} agreements`;
  }

  telOf(phone: string): string {
    return phone.replace(/[^\d+]/g, '');
  }

  async archive(): Promise<void> {
    const vendorId = this.id();
    await this.vendorService.archive(vendorId);
    await this.load();
    this.toast.show('Vendor archived. Their expenses are still included in totals.', 'success', {
      action: { label: 'Undo', run: () => void this.undoArchive(vendorId) },
    });
  }

  private async undoArchive(vendorId: string): Promise<void> {
    await this.vendorService.restore(vendorId);
    if (vendorId === this.id()) {
      await this.load();
    }
    this.toast.show('Vendor restored.');
  }

  async restore(): Promise<void> {
    await this.vendorService.restore(this.id());
    await this.load();
    this.toast.show('Vendor restored.');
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
    await this.vendorService.delete(this.id());
    this.toast.show('Vendor deleted permanently.');
    void this.router.navigate(['/vendors']);
  }
}
