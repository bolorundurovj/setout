import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { ItemPriceSummary, ItemRead } from '@setout/api-client';
import { formatMoney } from '../budget/money';
import { debounce } from '../ui/debounce';
import { IconComponent } from '../ui/icon.component';
import { PaginationComponent } from '../ui/pagination.component';
import { PAGE_SIZE } from '../ui/paging';
import { ToggleComponent } from '../ui/toggle.component';
import { TopbarComponent } from '../ui/topbar.component';
import { ItemFormComponent } from './item-form.component';
import { shortDay } from '../vendors/record-expenses';
import { ItemService } from './item.service';

@Component({
  selector: 'app-items',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IconComponent,
    ItemFormComponent,
    PaginationComponent,
    RouterLink,
    ToggleComponent,
    TopbarComponent,
  ],
  templateUrl: './items.component.html',
  styleUrl: './items.component.scss',
})
export class ItemsComponent {
  readonly items = inject(ItemService);
  private readonly router = inject(Router);

  readonly notSet = '—';

  readonly search = signal('');
  readonly showForm = signal(false);
  readonly includeArchived = signal(false);
  readonly pageSize = PAGE_SIZE;

  private readonly debouncedSearch = debounce<string>(
    (text) => void this.items.load(text, this.includeArchived()),
  );

  constructor() {
    void this.items.load();
    inject(DestroyRef).onDestroy(() => this.debouncedSearch.cancel());
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  onSearch(event: Event): void {
    this.search.set(this.value(event));
    this.debouncedSearch.call(this.search());
  }

  async goTo(page: number): Promise<void> {
    await this.items.goTo(page);
  }

  openItem(itemId: string): void {
    void this.router.navigate(['/items', itemId]);
  }

  openForm(): void {
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
  }

  async setIncludeArchived(on: boolean): Promise<void> {
    this.debouncedSearch.cancel();
    this.includeArchived.set(on);
    await this.items.load(this.search(), on);
  }

  unitLabel(item: ItemRead): string {
    if (!item.unit) {
      return 'No unit recorded';
    }
    return item.unit.toLowerCase() === 'each' ? 'Each' : `Per ${item.unit}`;
  }

  subtitle(item: ItemRead): string {
    return item.archived_at ? `${this.unitLabel(item)} · Archived` : this.unitLabel(item);
  }

  lastBought(item: ItemRead): string {
    const last = item.prices
      .map((price) => price.last_paid_on)
      .sort()
      .at(-1);
    return last ? shortDay(last) : this.notSet;
  }

  money(minor: number, price: ItemPriceSummary): string {
    return formatMoney(minor, price.currency_code, price.currency_exponent);
  }
}
