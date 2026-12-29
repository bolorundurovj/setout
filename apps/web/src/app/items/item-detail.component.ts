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
import type { ItemPriceSeries, ItemPrices, ItemRead } from '@setout/api-client';
import { formatMoney } from '../budget/money';
import { ChangeHistoryComponent } from '../changes/change-history.component';
import type { ChangeTarget } from '../changes/change.service';
import { formatDay } from '../shared/dates';
import { ToastService } from '../toast.service';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { DrawerComponent } from '../ui/drawer.component';
import { IconComponent } from '../ui/icon.component';
import { PaginationComponent } from '../ui/pagination.component';
import { PAGE_SIZE, pageOf } from '../ui/paging';
import { CHART_HEIGHT, CHART_WIDTH, type PriceChart, priceChart } from './item-chart';
import { ItemFormComponent } from './item-form.component';
import { ItemService } from './item.service';
import { type RecordExpense, expenseMoney, shortDay } from '../vendors/record-expenses';

@Component({
  selector: 'app-item-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ChangeHistoryComponent,
    DeleteConfirmDirective,
    DrawerComponent,
    IconComponent,
    ItemFormComponent,
    PaginationComponent,
    RouterLink,
  ],
  templateUrl: './item-detail.component.html',
  styleUrl: './item-detail.component.scss',
})
export class ItemDetailComponent {
  readonly items = inject(ItemService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  private readonly title = inject(Title);

  readonly id = input.required<string>();

  readonly item = signal<ItemRead | null>(null);
  readonly prices = signal<ItemPrices | null>(null);
  readonly loading = signal(true);
  readonly editing = signal(false);
  readonly pendingDelete = signal(false);
  readonly deleteConfirmationText = signal('');
  readonly historyTarget = computed<ChangeTarget>(() => ({ entity: 'item', id: this.id() }));
  readonly name = computed(() => this.item()?.name ?? this.prices()?.name ?? '');
  readonly pageSize = PAGE_SIZE;
  readonly chartWidth = CHART_WIDTH;
  readonly chartHeight = CHART_HEIGHT;
  readonly charts = computed(
    () => new Map<string, PriceChart>(this.series().map((s) => [s.currency_code, priceChart(s)])),
  );
  readonly projectCount = computed(
    () =>
      new Set([
        ...this.series().flatMap((s) => s.points.map((point) => point.project_id)),
        ...(this.expenses() ?? []).map((row) => row.project_id),
      ]).size,
  );

  readonly notSet = '—';

  readonly series = computed<ItemPriceSeries[]>(() => this.prices()?.series ?? []);

  readonly historyOpen = signal(false);
  readonly expenses = signal<RecordExpense[] | null>([]);
  readonly expensePage = signal(1);
  readonly pagedExpenses = computed(() => pageOf(this.expenses() ?? [], this.expensePage()));
  private readonly vendorByExpense = computed(
    () =>
      new Map(
        this.series().flatMap((s) =>
          s.points.map((point) => [point.expense_id, point.vendor_name] as const),
        ),
      ),
  );

  constructor() {
    effect(() => {
      this.id();
      void this.load();
    });
    effect(() => {
      const name = this.name();
      if (name) {
        this.title.setTitle(`${name} · Setout`);
      }
    });
  }

  async load(): Promise<void> {
    const [item, prices, expenses] = await Promise.all([
      this.items.get(this.id()),
      this.items.prices(this.id()),
      this.items.expenses(this.id()),
    ]);
    this.item.set(item);
    this.prices.set(prices);
    this.expenses.set(expenses);
    this.loading.set(false);
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  startEdit(): void {
    this.editing.set(true);
  }

  cancelEdit(): void {
    this.editing.set(false);
  }

  async onSaved(): Promise<void> {
    this.editing.set(false);
    await this.load();
  }

  async archive(): Promise<void> {
    const itemId = this.id();
    await this.items.archive(itemId);
    await this.load();
    this.toast.show(`${this.name()} archived.`, 'success', {
      action: { label: 'Undo', run: () => void this.undoArchive(itemId) },
    });
  }

  private async undoArchive(itemId: string): Promise<void> {
    await this.items.restore(itemId);
    if (itemId === this.id()) {
      await this.load();
    }
    this.toast.show('Item restored.');
  }

  async restore(): Promise<void> {
    await this.items.restore(this.id());
    await this.load();
    this.toast.show('Item restored.');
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

  async deletePermanently(): Promise<void> {
    if (!this.canConfirmDelete()) {
      return;
    }
    await this.items.delete(this.id());
    this.toast.show('Item permanently deleted.');
    void this.router.navigate(['/items']);
  }

  chartOf(series: ItemPriceSeries): PriceChart {
    return this.charts().get(series.currency_code) ?? { line: '', dots: [] };
  }

  chartLabel(series: ItemPriceSeries): string {
    const count = series.count === 1 ? 'One purchase' : `${series.count} purchases`;
    return `${count} in ${series.currency_code}, from ${this.money(series.lowest_price, series)} to ${this.money(series.highest_price, series)} ${this.unitLabel()}`;
  }

  lastRateLabel(series: ItemPriceSeries): string {
    return this.series().length > 1 ? `Last Unit Rate, ${series.currency_code}` : 'Last Unit Rate';
  }

  day(value: string): string {
    return formatDay(value);
  }

  projectsLabel(): string {
    const count = this.projectCount();
    return count === 1 ? 'used in 1 project' : `used in ${count} projects`;
  }

  money(minor: number, series: ItemPriceSeries): string {
    return formatMoney(minor, series.currency_code, series.currency_exponent);
  }

  subtitle(): string {
    const unit = this.unitLabel();
    const parts = [unit.charAt(0).toUpperCase() + unit.slice(1), this.projectsLabel()];
    if (this.item()?.archived_at) {
      parts.push('Archived');
    }
    return parts.join(' · ');
  }

  unitLabel(): string {
    const unit = this.item()?.unit ?? this.prices()?.unit;
    if (!unit) {
      return 'no unit recorded';
    }
    return unit.toLowerCase() === 'each' ? 'each' : `per ${unit}`;
  }

  changeLabel(series: ItemPriceSeries): string {
    if (series.change_percent === null) {
      return this.notSet;
    }
    const rounded = Math.abs(series.change_percent).toFixed(1);
    if (series.change_percent > 0) {
      return `up ${rounded}%`;
    }
    return series.change_percent < 0 ? `down ${rounded}%` : 'no change';
  }

  hasIncreased(series: ItemPriceSeries): boolean {
    return (series.change_percent ?? 0) > 0;
  }

  changeSince(series: ItemPriceSeries): string {
    return `since ${formatDay(series.first_paid_on)}, from ${this.money(series.first_price, series)}`;
  }

  purchaseLine(row: RecordExpense): string {
    if (row.unit_rate !== null && row.quantity !== null) {
      const rate = formatMoney(row.unit_rate, row.currency_code, row.currency_exponent);
      return `${row.description} · ${Number(row.quantity)} × ${rate}`;
    }
    return `${row.description} · ${shortDay(row.spent_on)}`;
  }

  purchaseDetail(row: RecordExpense): string {
    const vendor = this.vendorByExpense().get(row.id);
    return vendor ? `${formatDay(row.spent_on)} · ${vendor}` : formatDay(row.spent_on);
  }

  expenseMoney(row: RecordExpense): string {
    return expenseMoney(row);
  }

  priceTitle(series: ItemPriceSeries): string {
    return this.series().length > 1 ? `Price History · ${series.currency_code}` : 'Price History';
  }

  left(x: number): number {
    return (x / CHART_WIDTH) * 100;
  }

  top(y: number): number {
    return (y / CHART_HEIGHT) * 100;
  }
}
