import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { VendorCurrencyTotal, VendorRead } from '@setout/api-client';
import { formatMoney } from '../budget/money';
import { debounce } from '../ui/debounce';
import { IconComponent } from '../ui/icon.component';
import { PaginationComponent } from '../ui/pagination.component';
import { PAGE_SIZE } from '../ui/paging';
import { ToggleComponent } from '../ui/toggle.component';
import { TopbarComponent } from '../ui/topbar.component';
import { VendorService, type VendorCommitments } from './vendor.service';

@Component({
  selector: 'app-vendors',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, PaginationComponent, RouterLink, ToggleComponent, TopbarComponent],
  templateUrl: './vendors.component.html',
  styleUrl: './vendors.component.scss',
})
export class VendorsComponent {
  readonly vendorService = inject(VendorService);
  private readonly router = inject(Router);

  readonly notSet = '—';
  readonly pageSize = PAGE_SIZE;
  readonly commitments = signal<Map<string, VendorCommitments> | null>(null);

  readonly search = signal('');
  readonly includeArchived = signal(false);
  private readonly debouncedSearch = debounce<string>(
    (text) => void this.vendorService.load(text, this.includeArchived()),
  );

  constructor() {
    void this.vendorService.load();
    void this.vendorService.commitmentCounts().then((counts) => this.commitments.set(counts));
    inject(DestroyRef).onDestroy(() => this.debouncedSearch.cancel());
  }

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  onSearch(event: Event): void {
    this.search.set(this.inputValue(event));
    this.debouncedSearch.call(this.search());
  }

  async setIncludeArchived(on: boolean): Promise<void> {
    this.debouncedSearch.cancel();
    this.includeArchived.set(on);
    await this.vendorService.load(this.search(), on);
  }

  async goTo(page: number): Promise<void> {
    await this.vendorService.goTo(page);
  }

  open(vendorId: string): void {
    void this.router.navigate(['/vendors', vendorId]);
  }

  newVendor(): void {
    void this.router.navigate(['/vendors/new']);
  }

  subtitle(vendor: VendorRead): string {
    const parts: string[] = [];
    if (vendor.trade) {
      parts.push(vendor.trade);
    }
    const counts = this.commitments()?.get(vendor.id);
    if (counts?.agreements) {
      parts.push(counts.agreements === 1 ? '1 agreement' : `${counts.agreements} agreements`);
    }
    if (counts?.deliveries) {
      parts.push(
        counts.deliveries === 1 ? '1 delivery due' : `${counts.deliveries} deliveries due`,
      );
    }
    if (vendor.archived_at) {
      parts.push('Archived');
    }
    return parts.join(' · ');
  }

  contactLabel(vendor: VendorRead): string {
    return vendor.contact_name ?? this.notSet;
  }

  phoneLabel(vendor: VendorRead): string {
    return vendor.phone ?? this.notSet;
  }

  formatSpent(total: VendorCurrencyTotal): string {
    return formatMoney(total.spent_amount, total.currency_code, total.currency_exponent);
  }
}
