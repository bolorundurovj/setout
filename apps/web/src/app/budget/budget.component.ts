import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { BudgetItemRead, CategoryRead, CostType, ProjectRead } from '@setout/api-client';
import { ChangeHistoryComponent } from '../changes/change-history.component';
import { parseTimestamp } from '../shared/dates';
import { ToastService } from '../toast.service';
import { ComboboxComponent } from '../ui/combobox.component';
import { counted } from '../ui/count.pipe';
import { currencySymbol } from '../ui/currency-pill.component';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { DrawerComponent } from '../ui/drawer.component';
import { IconComponent } from '../ui/icon.component';
import { MoneyHintComponent } from '../ui/money-hint.component';
import { ToggleComponent } from '../ui/toggle.component';
import { BudgetService } from './budget.service';
import { formatAmountInput, formatMoney, parseMoney } from './money';

const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** A timestamp's day as '1 October' in the current year, and with its year otherwise. */
export function setDay(value: string, today = new Date()): string {
  const day = parseTimestamp(value);
  return (day.getFullYear() === today.getFullYear() ? DAY_MONTH : DAY_MONTH_YEAR).format(day);
}

export interface CostTypeOption {
  value: '' | CostType;
  label: string;
}

export interface CategoryUsage {
  percent: number | null;
  label: string;
  level: 'over' | 'near' | 'ok';
  width: number;
}

/** Share of a budget that has been spent; over 100% is danger, 90% or more is warn. */
export function categoryUsage(budgeted: number, spent: number): CategoryUsage {
  if (budgeted <= 0) {
    return spent > 0
      ? { percent: null, label: 'No budget', level: 'over', width: 100 }
      : { percent: null, label: '0%', level: 'ok', width: 0 };
  }
  const percent = Math.round((spent / budgeted) * 100);
  const level = spent > budgeted ? 'over' : percent >= 90 ? 'near' : 'ok';
  return { percent, label: `${percent}%`, level, width: Math.min(100, (spent / budgeted) * 100) };
}

@Component({
  selector: 'app-budget',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ChangeHistoryComponent,
    ComboboxComponent,
    DeleteConfirmDirective,
    DrawerComponent,
    FormsModule,
    IconComponent,
    MoneyHintComponent,
    NgTemplateOutlet,
    RouterLink,
    ToggleComponent,
  ],
  templateUrl: './budget.component.html',
  styleUrl: './budget.component.scss',
})
export class BudgetComponent {
  readonly project = input.required<ProjectRead>();

  readonly budget = inject(BudgetService);
  private readonly toast = inject(ToastService);

  readonly openIds = signal<ReadonlySet<string>>(new Set());
  readonly newCategoryName = signal('');
  readonly includeArchived = signal(false);
  readonly changesFor = signal<BudgetItemRead | null>(null);

  readonly itemDescription = signal('');
  readonly itemAmount = signal('');
  readonly itemCostType = signal<'' | CostType>('');
  readonly addingTo = signal<string | null>(null);

  readonly editingItem = signal<string | null>(null);
  readonly editAmount = signal('');
  readonly savingEdit = signal(false);

  readonly pendingDelete = signal<string | null>(null);
  readonly deleteConfirmationText = signal('');

  readonly subcategoryFor = signal<string | null>(null);
  readonly subcategoryName = signal('');
  readonly renaming = signal<string | null>(null);
  readonly renameText = signal('');

  readonly costTypes: CostTypeOption[] = [
    { value: '', label: 'None' },
    { value: 'labour', label: 'Labour' },
    { value: 'material', label: 'Material' },
    { value: 'fixed', label: 'Fixed' },
  ];

  readonly symbol = computed(() => currencySymbol(this.project().currency_code));

  readonly availablePresets = computed(() => {
    const used = new Set(this.budget.categories().map((category) => category.name.toLowerCase()));
    return this.budget.presetNames().filter((name) => !used.has(name.toLowerCase()));
  });

  private readonly childrenByParent = computed(() => {
    const categories = this.budget.categories();
    const ids = new Set(categories.map((category) => category.id));
    const map = new Map<string | null, CategoryRead[]>();
    for (const category of categories) {
      const parent = category.parent_id && ids.has(category.parent_id) ? category.parent_id : null;
      map.set(parent, [...(map.get(parent) ?? []), category]);
    }
    return map;
  });

  readonly topLevel = computed(() => this.childrenByParent().get(null) ?? []);

  private readonly archivedIds = computed(
    () =>
      new Set(
        this.budget
          .categories()
          .filter((category) => category.archived_at)
          .map((category) => category.id),
      ),
  );

  readonly activeCategories = computed(() =>
    this.budget.categories().filter((category) => !category.archived_at),
  );

  readonly itemCount = computed(() =>
    Object.values(this.budget.budget()?.item_summaries ?? {}).reduce(
      (total, summary) => total + summary.item_count,
      0,
    ),
  );

  readonly spentTotal = computed(() => this.project().spent_amount);
  readonly overBudget = computed(() => this.spentTotal() > this.budget.budgetedTotal());
  readonly remaining = computed(() => Math.abs(this.budget.budgetedTotal() - this.spentTotal()));

  readonly totalsLine = computed(
    () =>
      `${counted(this.activeCategories().length, 'category', 'categories')} · ` +
      counted(this.itemCount(), 'budget item'),
  );

  constructor() {
    queueMicrotask(() => {
      void this.budget.load(this.project().id);
      void this.budget.loadPresets();
    });
  }

  childrenOf(category: CategoryRead): CategoryRead[] {
    return this.childrenByParent().get(category.id) ?? [];
  }

  isOpen(category: CategoryRead): boolean {
    return this.openIds().has(category.id);
  }

  usage(category: CategoryRead): CategoryUsage {
    return categoryUsage(category.budgeted_amount, category.spent_amount);
  }

  summaryLine(category: CategoryRead, open = true): string {
    const count = category.is_group
      ? counted(this.childrenOf(category).length, 'subcategory', 'subcategories')
      : counted(this.itemCountOf(category.id), 'item');
    return open && category.spent_amount > 0
      ? `${count} · ${this.money(category.spent_amount)} spent`
      : count;
  }

  itemCountOf(categoryId: string): number {
    return this.budget.budget()?.item_summaries?.[categoryId]?.item_count ?? 0;
  }

  itemsFor(categoryId: string): BudgetItemRead[] {
    return this.budget.items()[categoryId] ?? [];
  }

  costTypeLabel(item: BudgetItemRead): string {
    return this.costTypes.find((option) => option.value === (item.cost_type ?? ''))?.label ?? '';
  }

  itemDates(item: BudgetItemRead): string {
    const set = `Set ${setDay(item.set_at)}`;
    return item.updated_at !== item.created_at
      ? `${set} · Changed ${setDay(item.updated_at)}`
      : set;
  }

  money(minor: number): string {
    const project = this.project();
    return formatMoney(minor, project.currency_code, project.currency_exponent);
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private resetItemDraft(categoryId: string | null): void {
    this.addingTo.set(categoryId);
    this.itemDescription.set('');
    this.itemAmount.set('');
    this.itemCostType.set('');
  }

  /** Item inputs are shared, so they only count for the category they were typed in. */
  draftFor(category: CategoryRead): { description: string; amount: string; costType: string } {
    return this.addingTo() === category.id
      ? {
          description: this.itemDescription(),
          amount: this.itemAmount(),
          costType: this.itemCostType(),
        }
      : { description: '', amount: '', costType: '' };
  }

  setDraft(category: CategoryRead, field: 'description' | 'amount' | 'costType', text: string) {
    if (this.addingTo() !== category.id) this.resetItemDraft(category.id);
    if (field === 'description') this.itemDescription.set(text);
    else if (field === 'amount') this.itemAmount.set(text);
    else this.itemCostType.set(text as '' | CostType);
  }

  /** The first item of an empty category may be left unnamed; it takes the category's name. */
  descriptionFor(category: CategoryRead): string {
    const typed = this.itemDescription().trim();
    if (typed) return typed;
    return this.itemCountOf(category.id) === 0 && this.itemsFor(category.id).length === 0
      ? category.name
      : '';
  }

  canAddItem(category: CategoryRead): boolean {
    if (this.addingTo() !== category.id) return false;
    const budgeted = parseMoney(this.itemAmount(), this.project().currency_exponent);
    return this.descriptionFor(category).length > 0 && budgeted !== null && budgeted >= 0;
  }

  async addItem(category: CategoryRead): Promise<void> {
    const budgeted = parseMoney(this.itemAmount(), this.project().currency_exponent);
    if (!this.canAddItem(category) || budgeted === null) return;
    try {
      await this.budget.addItem(
        this.project().id,
        category.id,
        this.descriptionFor(category),
        budgeted,
        this.itemCostType() || null,
        this.includeArchived(),
      );
    } catch {
      this.toast.show(this.budget.error() ?? 'Could not add the budget item.', 'error');
      return;
    }
    this.resetItemDraft(category.id);
    this.toast.show('Budget item added.');
  }

  startEdit(item: BudgetItemRead): void {
    this.editingItem.set(item.id);
    this.editAmount.set(formatAmountInput(item.budgeted_amount, this.project().currency_exponent));
  }

  async saveEdit(item: BudgetItemRead): Promise<void> {
    const amount = parseMoney(this.editAmount(), this.project().currency_exponent);
    if (this.savingEdit()) return;
    if (amount === null || amount < 0) {
      this.toast.show('Enter a valid amount.', 'error');
      return;
    }
    this.savingEdit.set(true);
    try {
      await this.budget.updateItem(
        this.project().id,
        item.category_id,
        item.id,
        amount,
        this.includeArchived(),
      );
      this.editingItem.set(null);
    } catch {
      this.toast.show('Could not update the budget item.', 'error');
    } finally {
      this.savingEdit.set(false);
    }
  }

  async archiveItem(category: CategoryRead, item: BudgetItemRead): Promise<void> {
    try {
      await this.budget.archiveItem(
        this.project().id,
        category.id,
        item.id,
        this.includeArchived(),
      );
    } catch {
      this.toast.show('Could not archive the budget item.', 'error');
      return;
    }
    this.toast.show(`${item.description} archived.`, 'success', {
      action: { label: 'Undo', run: () => void this.restoreItem(category, item.id) },
    });
  }

  async restoreItem(category: CategoryRead, itemId: string): Promise<void> {
    const restored = await this.budget.restoreItem(
      this.project().id,
      category.id,
      itemId,
      this.includeArchived(),
    );
    this.toast.show(
      restored
        ? 'Budget item restored.'
        : (this.budget.error() ?? 'Could not restore that budget item.'),
      restored ? 'success' : 'error',
    );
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

  async deleteItemPermanently(category: CategoryRead, itemId: string): Promise<void> {
    if (!this.canConfirmDelete()) return;
    const done = await this.budget.deleteItem(
      this.project().id,
      category.id,
      itemId,
      this.includeArchived(),
    );
    this.cancelDelete();
    this.toast.show(
      done
        ? 'Budget item deleted permanently.'
        : (this.budget.error() ?? 'Could not delete that budget item.'),
      done ? 'success' : 'error',
    );
  }

  async setIncludeArchived(on: boolean): Promise<void> {
    this.includeArchived.set(on);
    this.cancelDelete();
    await Promise.all([
      this.budget.load(this.project().id, on),
      ...[...this.openIds()]
        .filter((id) => !this.archivedIds().has(id))
        .map((id) => this.budget.loadItems(id, on)),
    ]);
  }

  async toggleCategory(category: CategoryRead): Promise<void> {
    const open = new Set(this.openIds());
    if (open.has(category.id)) {
      open.delete(category.id);
      this.openIds.set(open);
      return;
    }
    open.add(category.id);
    this.openIds.set(open);
    // The server does not list the items of an archived category.
    if (category.is_group || category.archived_at) return;
    this.resetItemDraft(category.id);
    await this.budget.loadItems(category.id, this.includeArchived());
  }

  async addCategory(): Promise<void> {
    const name = this.newCategoryName().trim();
    if (!name) return;
    const added = await this.budget.addCategory(this.project().id, { name, parent_id: null });
    if (!added) {
      this.toast.show(this.budget.error() ?? 'Could not add the category.', 'error');
      return;
    }
    this.newCategoryName.set('');
    this.toast.show(`${name} added.`);
  }

  startSubcategory(category: CategoryRead): void {
    this.renaming.set(null);
    this.subcategoryFor.set(category.id);
    this.subcategoryName.set('');
  }

  async addSubcategory(parent: CategoryRead): Promise<void> {
    const name = this.subcategoryName().trim();
    if (!name) return;
    const added = await this.budget.addCategory(this.project().id, { name, parent_id: parent.id });
    if (!added) {
      this.toast.show(this.budget.error() ?? 'Could not add the subcategory.', 'error');
      return;
    }
    this.subcategoryFor.set(null);
    this.subcategoryName.set('');
    this.openIds.update((open) => new Set(open).add(parent.id));
    this.toast.show(`${name} added under ${parent.name}.`);
  }

  startRename(category: CategoryRead): void {
    this.subcategoryFor.set(null);
    this.renaming.set(category.id);
    this.renameText.set(category.name);
  }

  async rename(category: CategoryRead): Promise<void> {
    const name = this.renameText().trim();
    if (!name || name === category.name) {
      this.renaming.set(null);
      return;
    }
    const done = await this.budget.renameCategory(this.project().id, category.id, name);
    if (done) this.renaming.set(null);
    this.toast.show(
      done ? `Renamed to ${name}.` : (this.budget.error() ?? 'Could not rename the category.'),
      done ? 'success' : 'error',
    );
  }

  async archiveCategory(category: CategoryRead): Promise<void> {
    const done = await this.budget.archiveCategory(
      this.project().id,
      category.id,
      this.includeArchived(),
    );
    if (!done) {
      this.toast.show(this.budget.error() ?? 'Could not archive the category.', 'error');
      return;
    }
    this.toast.show(`${category.name} archived.`, 'success', {
      action: { label: 'Undo', run: () => void this.restoreCategory(category) },
    });
  }

  async restoreCategory(category: CategoryRead): Promise<void> {
    const done = await this.budget.restoreCategory(
      this.project().id,
      category.id,
      this.includeArchived(),
    );
    this.toast.show(
      done
        ? `${category.name} restored.`
        : (this.budget.error() ?? 'Could not restore the category.'),
      done ? 'success' : 'error',
    );
  }

  async deleteCategoryPermanently(category: CategoryRead): Promise<void> {
    if (!this.canConfirmDelete()) return;
    const done = await this.budget.deleteCategory(
      this.project().id,
      category.id,
      this.includeArchived(),
    );
    if (done) this.cancelDelete();
    this.toast.show(
      done
        ? `${category.name} deleted permanently.`
        : (this.budget.error() ?? 'Could not delete the category.'),
      done ? 'success' : 'error',
    );
  }
}
