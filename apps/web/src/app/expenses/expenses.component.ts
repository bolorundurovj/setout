import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type { ExpenseRead, ExpenseSort, ProjectRead } from '@setout/api-client';
import { AgreementService } from '../agreements/agreement.service';
import { BudgetService } from '../budget/budget.service';
import { formatMoney } from '../budget/money';
import { DeliveryService } from '../deliveries/delivery.service';
import { ItemService } from '../items/item.service';
import { PersonService } from '../people/person.service';
import { calendarDay } from '../shared/dates';
import { ToastService } from '../toast.service';
import { ButtonComponent } from '../ui/button.component';
import type { Chip } from '../ui/chip-group.component';
import { debounce } from '../ui/debounce';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { DrawerComponent } from '../ui/drawer.component';
import { IconComponent } from '../ui/icon.component';
import { PaginationComponent } from '../ui/pagination.component';
import { PAGE_SIZE } from '../ui/paging';
import { ToggleComponent } from '../ui/toggle.component';
import { VendorService } from '../vendors/vendor.service';
import { AddExpenseComponent } from './add-expense.component';
import {
  ExpenseService,
  UNCATEGORISED,
  type ExpenseFilters,
  type MonthGroup,
} from './expense.service';
import { FilterMenuComponent } from './filter-menu.component';
import { OptionListComponent } from './option-list.component';

const SORTS: Chip[] = [
  { value: 'recent', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'largest', label: 'Largest First' },
  { value: 'smallest', label: 'Smallest First' },
];

const COST_TYPES: Record<string, string> = {
  material: 'Material',
  labour: 'Labour',
  fixed: 'Fixed',
};

// Months shown open when no filter is set; older months collapse to one row.
const OPEN_MONTHS = 2;

function startOfToday(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

const SHORT_DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const LONG_MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });

export interface MonthView {
  month: string;
  label: string;
  count: number;
  amount: number;
  open: boolean;
  group: MonthGroup | undefined;
}

@Component({
  selector: 'app-expenses',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AddExpenseComponent,
    ButtonComponent,
    DeleteConfirmDirective,
    DrawerComponent,
    FilterMenuComponent,
    FormsModule,
    IconComponent,
    NgTemplateOutlet,
    OptionListComponent,
    PaginationComponent,
    ToggleComponent,
  ],
  templateUrl: './expenses.component.html',
  styleUrl: './expenses.component.scss',
})
export class ExpensesComponent {
  readonly project = input.required<ProjectRead>();
  readonly filters = input<ExpenseFilters>({});
  readonly openExpenseId = input('');

  readonly expenses = inject(ExpenseService);
  readonly vendors = inject(VendorService);
  readonly people = inject(PersonService);
  readonly items = inject(ItemService);
  private readonly budget = inject(BudgetService);
  private readonly agreements = inject(AgreementService);
  private readonly deliveries = inject(DeliveryService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly drawerOpen = signal(false);
  readonly editingExpense = signal<ExpenseRead | null>(null);
  readonly assigning = signal(false);
  readonly includeArchived = signal(false);
  readonly pendingDelete = signal<string | null>(null);
  readonly deleteConfirmationText = signal('');
  readonly selected = signal<Set<string>>(new Set());
  readonly bulkCategoryId = signal<string>('');
  private readonly openOverrides = signal<Record<string, boolean>>({});
  private requestedMonths = new Set<string>();

  searchFocused = false;
  readonly search = signal('');
  readonly vendorId = signal('');
  readonly paidById = signal('');
  readonly itemId = signal('');
  readonly from = signal('');
  readonly to = signal('');
  readonly sort = signal<ExpenseSort>('recent');

  readonly sortChips = SORTS;
  readonly notSet = '—';

  readonly categoryId = computed(() => this.filters().categoryId ?? '');
  readonly uncategorisedOnly = computed(() => this.filters().uncategorisedOnly ?? false);

  readonly allFilters = computed<ExpenseFilters>(() => ({
    ...this.filters(),
    categoryId: this.uncategorisedOnly() ? '' : this.categoryId(),
    uncategorisedOnly: this.uncategorisedOnly(),
    includeArchived: this.includeArchived(),
  }));

  readonly uncategorised = computed(
    () => this.expenses.categoryPage(this.project().id, UNCATEGORISED)?.rows ?? [],
  );
  readonly uncategorisedTotal = computed(
    () => this.expenses.categoryPage(this.project().id, UNCATEGORISED)?.total ?? 0,
  );
  readonly uncategorisedPage = computed(
    () => this.expenses.categoryPage(this.project().id, UNCATEGORISED)?.page ?? 1,
  );
  readonly uncategorisedStatus = computed(() =>
    this.expenses.categoryStatus(this.project().id, UNCATEGORISED),
  );
  readonly uncategorisedCount = computed(() => this.expenses.summary()?.uncategorised_count ?? 0);
  readonly allSelected = computed(
    () =>
      this.uncategorised().length > 0 &&
      this.uncategorised().every((e) => this.selected().has(e.id)),
  );
  readonly selectedCount = computed(() => this.selected().size);
  readonly canAssign = computed(() => this.selectedCount() > 0 && this.bulkCategoryId() !== '');
  readonly assignableCategories = computed(() =>
    this.budget.categories().filter((s) => !s.is_group),
  );
  readonly assignableChips = computed<Chip[]>(() =>
    this.assignableCategories().map((c) => ({ value: c.id, label: c.name })),
  );
  readonly categoryChips = computed<Chip[]>(() => [
    { value: '', label: 'Any Category' },
    ...this.budget.categories().map((c) => ({ value: c.id, label: c.name })),
  ]);

  readonly vendorChips = computed<Chip[]>(() => [
    { value: '', label: 'Any Vendor' },
    ...this.vendors.choices().map((v) => ({ value: v.id, label: v.name, detail: v.trade })),
  ]);
  readonly personChips = computed<Chip[]>(() => [
    { value: '', label: 'Anyone' },
    ...this.people.choices().map((p) => ({ value: p.id, label: p.name, detail: p.role })),
  ]);
  readonly itemChips = computed<Chip[]>(() => [
    { value: '', label: 'Any Item' },
    ...this.items.choices().map((i) => ({ value: i.id, label: i.name, detail: i.unit })),
  ]);

  private readonly vendorNames = computed(
    () => new Map(this.vendors.choices().map((v) => [v.id, v.name])),
  );
  private readonly personNames = computed(
    () => new Map(this.people.choices().map((p) => [p.id, p.name])),
  );
  private readonly agreementNames = computed(
    () => new Map(this.agreements.agreements().map((a) => [a.id, a.description])),
  );
  private readonly advancePayers = computed(() => {
    const projectId = this.project().id;
    return new Set(
      this.agreements
        .advances()
        .filter((a) => a.project_id === projectId && !a.archived_at)
        .map((a) => a.person_id),
    );
  });

  private readonly deliveriesToCome = computed(() => {
    const map = new Map<string, string>();
    for (const row of this.deliveries.outstanding(this.project().id).rows) {
      map.set(row.expense_id, row.description);
    }
    return map;
  });

  readonly categoryText = computed(() => {
    const id = this.categoryId();
    return (id && this.budget.categoryNames().get(id)) || 'Category';
  });
  readonly vendorText = computed(() =>
    this.chipText(this.vendorChips(), this.vendorId(), 'Vendor'),
  );
  readonly personText = computed(() =>
    this.chipText(this.personChips(), this.paidById(), 'Person'),
  );
  readonly itemText = computed(() => this.chipText(this.itemChips(), this.itemId(), 'Item'));
  readonly dateText = computed(() => {
    const from = this.from();
    const to = this.to();
    if (from && to) return `${this.day(from)} to ${this.day(to)}`;
    if (from) return `From ${this.day(from)}`;
    if (to) return `Until ${this.day(to)}`;
    return 'Any Date';
  });
  readonly sortText = computed(
    () => SORTS.find((s) => s.value === this.sort())?.label ?? 'Newest First',
  );

  readonly filtered = computed(() => {
    const f = this.allFilters();
    return [
      f.search,
      f.categoryId,
      f.uncategorisedOnly,
      f.vendorId,
      f.paidById,
      f.itemId,
      f.from,
      f.to,
    ].some(Boolean);
  });

  readonly summaryLine = computed(() => {
    const total = this.expenses.total();
    const noun = total === 1 ? 'expense' : 'expenses';
    return `${total} ${noun} · ${this.money(this.expenses.totalAmount())}`;
  });

  /** Months in display order with their counts, open state and loaded rows. */
  readonly months = computed<MonthView[]>(() => {
    const projectId = this.project().id;
    const payload = this.expenses.months();
    if (!payload || payload.project_id !== projectId) return [];
    const from = this.from().slice(0, 7);
    const to = this.to().slice(0, 7);
    const byFilter = this.filtered() || this.includeArchived();
    const overrides = this.openOverrides();
    const ordered = payload.months.filter(
      (m) => (!from || m.month >= from) && (!to || m.month <= to),
    );
    if (this.sort() !== 'oldest') ordered.reverse();
    const views: MonthView[] = [];
    ordered.forEach((summary, index) => {
      const group = this.expenses.monthGroup(projectId, summary.month);
      if (byFilter && group && group.total === 0) return;
      const fallbackOpen = byFilter || index < OPEN_MONTHS;
      views.push({
        month: summary.month,
        label: this.monthName(summary.month),
        count: group?.total ?? (byFilter ? 0 : summary.expense_count),
        amount: group?.amount ?? (byFilter ? 0 : summary.amount),
        open: overrides[summary.month] ?? fallbackOpen,
        group,
      });
    });
    return views;
  });

  readonly monthsLoading = computed(() => {
    const payload = this.expenses.months();
    return !payload || payload.project_id !== this.project().id
      ? this.expenses.monthsStatus() !== 'error'
      : false;
  });

  readonly fresh = computed(() => {
    const saved = this.expenses.lastSaved();
    return saved && saved.project_id === this.project().id && !saved.archived_at ? saved : null;
  });

  private openedExpenseId = '';
  private readonly debouncedSearch = debounce<string>((text) => {
    this.search.set(text);
    this.apply();
  });

  constructor() {
    effect(() => {
      const filters = this.filters();
      if (!this.searchFocused) this.search.set(filters.search ?? '');
      this.vendorId.set(filters.vendorId ?? '');
      this.paidById.set(filters.paidById ?? '');
      this.itemId.set(filters.itemId ?? '');
      this.from.set(filters.from ?? '');
      this.to.set(filters.to ?? '');
      this.sort.set(filters.sort ?? 'recent');
    });
    effect(() => {
      const projectId = this.project().id;
      const filters = this.allFilters();
      untracked(() => {
        void this.expenses.load(projectId, filters);
        this.expenses.resetMonthGroups(filters);
        this.requestedMonths = new Set();
        this.openOverrides.set({});
      });
    });
    effect(() => {
      const projectId = this.project().id;
      for (const view of this.months()) {
        if (!view.open || view.group || this.requestedMonths.has(view.month)) continue;
        this.requestedMonths.add(view.month);
        untracked(() => void this.expenses.loadMonthGroup(projectId, view.month));
      }
    });
    effect(() => {
      const expenseId = this.openExpenseId();
      if (!expenseId) {
        this.openedExpenseId = '';
        return;
      }
      if (expenseId === this.openedExpenseId) return;
      this.openedExpenseId = expenseId;
      untracked(() => {
        if (expenseId === 'new') this.openDrawer();
        else void this.openExpenseById(expenseId);
      });
    });
    queueMicrotask(() => {
      const projectId = this.project().id;
      void this.expenses.loadMonths(projectId);
      void this.budget.load(projectId);
      void this.agreements.load(projectId);
      void this.agreements.loadAdvances(projectId);
      void this.deliveries.loadOutstanding(projectId);
      void this.vendors.loadChoices();
      void this.people.loadChoices();
      void this.items.loadChoices();
    });
    inject(DestroyRef).onDestroy(() => {
      this.debouncedSearch.cancel();
      this.expenses.markSaved(null);
    });
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private chipText(chips: Chip[], value: string, fallback: string): string {
    return (value && chips.find((c) => c.value === value)?.label) || fallback;
  }

  day(value: string): string {
    return SHORT_DAY.format(calendarDay(value));
  }

  /** The just-saved line says today or yesterday instead of a date when it can. */
  savedDay(value: string): string {
    const days = Math.round((startOfToday() - calendarDay(value).getTime()) / 86_400_000);
    if (days === 0) return 'today';
    if (days === 1) return 'yesterday';
    return this.day(value);
  }

  monthName(month: string): string {
    const [year, number] = month.split('-');
    return LONG_MONTH.format(new Date(Number(year), Number(number) - 1, 1));
  }

  monthLine(view: MonthView): string {
    const noun = view.count === 1 ? 'expense' : 'expenses';
    return `${view.count} ${noun} · ${this.money(view.amount)}`;
  }

  needsPages(group: MonthGroup | undefined): boolean {
    return !!group && group.total > PAGE_SIZE;
  }

  setMonthOpen(view: MonthView, open: boolean): void {
    this.openOverrides.update((all) => ({ ...all, [view.month]: open }));
  }

  async goToMonth(view: MonthView, page: number): Promise<void> {
    await this.expenses.loadMonthGroup(this.project().id, view.month, page);
  }

  monthStatus(view: MonthView): string {
    return this.expenses.monthGroupStatus(this.project().id, view.month);
  }

  onSearch(event: Event): void {
    this.search.set(this.value(event));
    this.debouncedSearch.call(this.search());
  }

  setFilter(field: 'vendorId' | 'paidById' | 'itemId', value: string): void {
    this[field].set(value);
    this.apply();
  }

  setCategory(categoryId: string): void {
    this.apply({ category: categoryId || null, uncategorised: null });
  }

  toggleUncategorised(): void {
    this.apply({ uncategorised: this.uncategorisedOnly() ? null : '1', category: null });
  }

  pickSort(value: string): void {
    this.sort.set((value as ExpenseSort) || 'recent');
    this.apply();
  }

  setDate(field: 'from' | 'to', event: Event): void {
    this[field].set(this.value(event));
    this.apply();
  }

  clearDates(): void {
    this.from.set('');
    this.to.set('');
    this.apply();
  }

  clear(): void {
    this.debouncedSearch.cancel();
    this.search.set('');
    this.vendorId.set('');
    this.paidById.set('');
    this.itemId.set('');
    this.from.set('');
    this.to.set('');
    this.apply({ category: null, uncategorised: null });
  }

  /** Filters are stored in the URL query; the route effect reloads the list when it changes. */
  private apply(extra: Record<string, string | null> = {}): void {
    this.assigning.set(false);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: this.search() || null,
        vendor: this.vendorId() || null,
        person: this.paidById() || null,
        item: this.itemId() || null,
        from: this.from() || null,
        to: this.to() || null,
        sort: this.sort() === 'recent' ? null : this.sort(),
        ...extra,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  money(minor: number): string {
    const project = this.project();
    return formatMoney(minor, project.currency_code, project.currency_exponent);
  }

  categoryName(expense: ExpenseRead): string {
    const id = expense.category_id;
    return (id && this.budget.categoryNames().get(id)) || 'Uncategorised';
  }

  /**
   * Vendor, payer, cost type or quantity, agreement, deliveries still to come, and a
   * missing receipt on uncategorised rows.
   */
  detailLine(expense: ExpenseRead): string {
    const parts: string[] = [];
    const vendor = expense.vendor_id && this.vendorNames().get(expense.vendor_id);
    if (vendor) parts.push(vendor);
    const payerId = expense.paid_by_id;
    const payer = payerId && this.personNames().get(payerId);
    if (payer) {
      parts.push(
        this.advancePayers().has(payerId) ? `Paid by ${payer} from advance` : `Paid by ${payer}`,
      );
    }
    const measured = expense.quantity !== null && expense.unit_rate !== null;
    if (expense.cost_type && !measured) {
      parts.push(COST_TYPES[expense.cost_type] ?? expense.cost_type);
    }
    const agreement = expense.agreement_id && this.agreementNames().get(expense.agreement_id);
    if (agreement) {
      parts.push(/agreement/i.test(agreement) ? agreement : `${agreement} agreement`);
    }
    if (measured) {
      parts.push(`${Number(expense.quantity)} × ${this.money(expense.unit_rate ?? 0)}`);
    }
    const toCome = this.deliveriesToCome().get(expense.id);
    if (toCome !== undefined) parts.push(toCome ? `${toCome} to come` : 'Delivery to come');
    if (!expense.category_id && !expense.archived_at && expense.attachment_count === 0) {
      parts.push('no receipt');
    }
    return parts.join(' · ');
  }

  attachmentTitle(expense: ExpenseRead): string {
    const count = expense.attachment_count;
    return count === 1 ? '1 attachment' : `${count} attachments`;
  }

  openDrawer(): void {
    this.editingExpense.set(null);
    this.drawerOpen.set(true);
  }

  edit(expense: ExpenseRead): void {
    this.editingExpense.set(expense);
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
    this.editingExpense.set(null);
    if (this.openExpenseId()) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { expense: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }

  private async openExpenseById(expenseId: string): Promise<void> {
    const cached = this.expenses.expenses().find((row) => row.id === expenseId);
    const expense = cached ?? (await this.expenses.get?.(expenseId)) ?? null;
    if (expense && this.openExpenseId() === expenseId) {
      this.edit(expense);
    }
  }

  onSaved(): void {
    // ExpenseService.add() and update() already refresh the visible list and summary.
  }

  dismissSaved(): void {
    this.expenses.markSaved(null);
  }

  startAssigning(): void {
    this.assigning.set(true);
    this.selected.set(new Set());
    this.bulkCategoryId.set('');
    void this.expenses.loadForCategory(this.project().id, UNCATEGORISED);
  }

  stopAssigning(): void {
    this.assigning.set(false);
    this.selected.set(new Set());
    this.bulkCategoryId.set('');
  }

  async goToUncategorised(page: number): Promise<void> {
    await this.expenses.loadForCategory(this.project().id, UNCATEGORISED, page);
  }

  toggleAll(): void {
    if (this.allSelected()) {
      this.selected.set(new Set());
    } else {
      this.selected.set(new Set(this.uncategorised().map((e) => e.id)));
    }
  }

  toggleOne(expenseId: string): void {
    const next = new Set(this.selected());
    if (next.has(expenseId)) {
      next.delete(expenseId);
    } else {
      next.add(expenseId);
    }
    this.selected.set(next);
  }

  async assignSelected(): Promise<void> {
    if (!this.canAssign()) return;
    const count = await this.expenses.categorise(this.project().id, {
      expense_ids: Array.from(this.selected()),
      category_id: this.bulkCategoryId(),
    });
    if (count === null) {
      this.toast.show(
        this.expenses.error() ?? 'Could not assign a category to those expenses.',
        'error',
      );
      return;
    }
    this.toast.show(`${count} expense${count === 1 ? '' : 's'} assigned.`, 'success');
    this.selected.set(new Set());
    this.bulkCategoryId.set('');
    if (this.uncategorisedTotal() === 0) {
      this.stopAssigning();
    }
  }

  /** Choose Category on one row uses the bulk endpoint with a single expense. */
  async categoriseOne(expense: ExpenseRead, categoryId: string, menu: FilterMenuComponent) {
    menu.close(false);
    const count = await this.expenses.categorise(this.project().id, {
      expense_ids: [expense.id],
      category_id: categoryId,
    });
    if (count === null) {
      this.toast.show(this.expenses.error() ?? 'Could not assign that category.', 'error');
      return;
    }
    const name = this.budget.categoryNames().get(categoryId) ?? 'the category';
    this.toast.show(`${expense.description} moved to ${name}.`);
  }

  /** Archive is reversible, so it runs at once and the toast offers Undo. */
  async archive(expense: ExpenseRead, menu?: FilterMenuComponent): Promise<void> {
    menu?.close(false);
    try {
      await this.expenses.archive(this.project().id, expense.id);
    } catch {
      this.toast.show(`Could not archive ${expense.description}.`, 'error');
      return;
    }
    if (this.expenses.lastSaved()?.id === expense.id) this.expenses.markSaved(null);
    this.toast.show('Expense Archived', 'success', {
      detail: `${expense.description} is excluded from totals.`,
      action: { label: 'Undo', run: () => void this.restore(expense) },
    });
  }

  async restore(expense: ExpenseRead, menu?: FilterMenuComponent): Promise<void> {
    menu?.close(false);
    try {
      await this.expenses.restore(this.project().id, expense.id);
    } catch {
      this.toast.show(`Could not restore ${expense.description}.`, 'error');
      return;
    }
    this.toast.show('Expense restored.');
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

  async deletePermanently(expenseId: string, menu?: FilterMenuComponent): Promise<void> {
    if (!this.canConfirmDelete()) return;
    try {
      await this.expenses.delete(this.project().id, expenseId);
    } catch {
      this.toast.show('Could not delete the expense.', 'error');
      return;
    }
    menu?.close(false);
    this.cancelDelete();
    this.toast.show('Expense permanently deleted.');
  }

  setIncludeArchived(on: boolean): void {
    this.assigning.set(false);
    this.includeArchived.set(on);
  }
}
