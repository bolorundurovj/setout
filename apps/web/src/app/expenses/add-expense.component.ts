import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type {
  AttachmentRead,
  CostType,
  ExpenseRead,
  ItemLastPrice,
  ProjectRead,
  CategorySuggestion,
} from '@setout/api-client';
import { AgreementService } from '../agreements/agreement.service';
import { AttachmentParent, AttachmentService } from '../attachments/attachment.service';
import { ChangeHistoryComponent } from '../changes/change-history.component';
import { ChangeTarget } from '../changes/change.service';
import { BudgetService } from '../budget/budget.service';
import { formatMoney, parseMoney } from '../budget/money';
import { ItemService } from '../items/item.service';
import { PersonService } from '../people/person.service';
import { ProjectService } from '../projects/project.service';
import { DeliveryService } from '../deliveries/delivery.service';
import { isoDay } from '../shared/dates';
import { ToastService } from '../toast.service';
import { ButtonComponent } from '../ui/button.component';
import { Chip, ChipGroupComponent } from '../ui/chip-group.component';
import { currencySymbol } from '../ui/currency-pill.component';
import { debounce } from '../ui/debounce';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { IconComponent } from '../ui/icon.component';
import { MoneyHintComponent } from '../ui/money-hint.component';
import { OptionPickerComponent } from '../ui/option-picker.component';
import { ToggleComponent } from '../ui/toggle.component';
import { VendorService } from '../vendors/vendor.service';
import { ExpenseService } from './expense.service';

// Up to this many categories show as chips; more use a picker.
const CATEGORY_CHIP_LIMIT = 12;

export interface BudgetImpact {
  tone: 'danger' | 'warn' | 'ok' | 'none';
  title: string;
  detail: string;
}

@Component({
  selector: 'app-add-expense',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    ChangeHistoryComponent,
    ChipGroupComponent,
    DeleteConfirmDirective,
    IconComponent,
    MoneyHintComponent,
    OptionPickerComponent,
    ToggleComponent,
  ],
  templateUrl: './add-expense.component.html',
  styleUrl: './add-expense.component.scss',
})
export class AddExpenseComponent {
  readonly project = input<ProjectRead | null>(null);
  /** Shows a Project field first, for New Expense opened outside a project. */
  readonly chooseProject = input(false);
  readonly expenseToEdit = input<ExpenseRead | null>(null);

  readonly saved = output<void>();
  readonly closed = output<void>();
  readonly isEditing = computed(() => this.expenseToEdit() !== null);

  readonly expenses = inject(ExpenseService);
  readonly items = inject(ItemService);
  readonly vendors = inject(VendorService);
  readonly people = inject(PersonService);
  readonly projects = inject(ProjectService);
  private readonly budget = inject(BudgetService);
  readonly agreements = inject(AgreementService);
  private readonly toast = inject(ToastService);
  private readonly deliveries = inject(DeliveryService);
  readonly attachments = inject(AttachmentService);

  readonly chosenProjectId = signal('');
  readonly current = computed<ProjectRead | null>(() => {
    if (!this.chooseProject()) return this.project();
    const id = this.chosenProjectId();
    return this.projects.choices().find((p) => p.id === id) ?? null;
  });

  readonly categoryId = signal('');
  readonly description = signal('');
  readonly spentOn = signal(isoDay());
  readonly costType = signal('');
  readonly amount = signal('');
  readonly quantity = signal('');
  readonly unitRate = signal('');
  readonly itemId = signal('');
  readonly vendorId = signal('');
  readonly agreementId = signal('');
  readonly paidById = signal('');
  readonly notes = signal('');

  readonly lastPrice = signal<ItemLastPrice | null>(null);
  readonly addingItem = signal(false);
  readonly newItemName = signal('');
  readonly newItemUnit = signal('');
  readonly outstandingDelivery = signal(false);
  readonly deliveryDescription = signal('');
  readonly deliveryExpected = signal('');
  readonly addingVendor = signal(false);
  readonly newVendorName = signal('');
  readonly suggestedCategoryId = signal<string | null>(null);
  readonly suggestedFrom = signal<'description' | 'history' | null>(null);
  readonly categoryExplicitlyCleared = signal(false);
  readonly moreOpen = signal(false);
  readonly pickingDate = signal(false);
  readonly submitted = signal(false);
  readonly dragging = signal(false);

  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly selectedFiles = signal<File[]>([]);
  readonly saveError = signal('');
  readonly submitting = signal(false);
  private pendingExpense: ExpenseRead | null = null;
  readonly lastArchived = signal<AttachmentRead | null>(null);
  readonly showArchivedAttachments = signal(false);
  readonly pendingDeleteAttachment = signal<string | null>(null);
  readonly deleteAttachmentText = signal('');
  private readonly debouncedDescription = debounce<string>(
    (text) => void this.suggestFromDescription(text),
    400,
  );

  readonly symbol = computed(() => {
    const project = this.current();
    return project ? currencySymbol(project.currency_code) : '';
  });

  readonly projectChips = computed<Chip[]>(() =>
    this.projects.choices().map((p) => ({ value: p.id, label: p.name, detail: p.currency_code })),
  );

  /** Budget figures belong to one project; figures for another project are never shown. */
  private readonly budgetReady = computed(() => {
    const project = this.current();
    return !!project && this.budget.budget()?.project_id === project.id;
  });

  readonly leafCategories = computed(() =>
    this.budgetReady() ? this.budget.categories().filter((category) => !category.is_group) : [],
  );

  readonly categoryChips = computed<Chip[]>(() => [
    { value: '', label: 'Uncategorised' },
    ...this.leafCategories().map((category) => ({ value: category.id, label: category.name })),
  ]);

  readonly categoryPicker = computed(() => this.categoryChips().length > CATEGORY_CHIP_LIMIT);

  readonly dateChips = computed<Chip[]>(() => [
    { value: isoDay(), label: 'Today' },
    { value: isoDay(1), label: 'Yesterday' },
  ]);

  readonly costTypeChips: Chip[] = [
    { value: 'material', label: 'Material' },
    { value: 'labour', label: 'Labour' },
    { value: 'fixed', label: 'Fixed' },
  ];

  readonly itemChips = computed<Chip[]>(() => [
    { value: '', label: 'No item' },
    ...this.items
      .choices()
      .map((item) => ({ value: item.id, label: item.name, detail: item.unit })),
  ]);

  readonly vendorChips = computed<Chip[]>(() => [
    { value: '', label: 'No vendor' },
    ...this.vendors
      .choices()
      .map((vendor) => ({ value: vendor.id, label: vendor.name, detail: vendor.trade })),
  ]);

  readonly payerChips = computed<Chip[]>(() => [
    { value: '', label: 'Me' },
    ...this.people
      .choices()
      .map((person) => ({ value: person.id, label: person.name, detail: person.role })),
  ]);

  readonly agreementChips = computed<Chip[]>(() => [
    { value: '', label: 'None' },
    ...this.agreements
      .agreements()
      .filter((a) => a.project_id === this.current()?.id)
      .map((a) => ({ value: a.id, label: `${a.vendor_name}: ${a.description}` })),
  ]);

  readonly agreementNote = computed(() => {
    const agreement = this.agreements.agreements().find((a) => a.id === this.agreementId());
    if (!agreement) return '';
    return agreement.balance_amount === 0
      ? 'This agreement is fully paid.'
      : `Balance: ${this.money(agreement.balance_amount)}.`;
  });

  readonly quantityValue = computed<number | null>(() => {
    const cleaned = this.quantity().replace(/[\s,]/g, '');
    if (!/^\d*\.?\d*$/.test(cleaned) || cleaned === '' || cleaned === '.') {
      return null;
    }
    const parsed = Number(cleaned);
    return parsed > 0 ? parsed : null;
  });

  readonly unitRateMinor = computed(() =>
    parseMoney(this.unitRate(), this.current()?.currency_exponent ?? 2),
  );

  readonly calculatedAmount = computed(() => {
    const quantity = this.quantityValue();
    const rate = this.unitRateMinor();
    return quantity === null || rate === null ? null : Math.round(quantity * rate);
  });

  readonly amountValue = computed(() => {
    const calculated = this.calculatedAmount();
    return calculated !== null
      ? calculated
      : parseMoney(this.amount(), this.current()?.currency_exponent ?? 2);
  });

  readonly changeTarget = computed<ChangeTarget | null>(() => {
    const expense = this.expenseToEdit();
    return expense ? { entity: 'expense', id: expense.id } : null;
  });

  readonly expenseAttachments = computed(() => {
    const expense = this.expenseToEdit();
    return expense ? this.attachments.forParent(this.parentOf(expense.id)) : [];
  });

  readonly projectError = computed(() =>
    this.submitted() && this.chooseProject() && !this.current() ? 'Choose a project.' : '',
  );

  readonly amountError = computed(() => {
    if (this.calculatedAmount() !== null) return '';
    const text = this.amount().trim();
    if (!text) return this.submitted() ? 'Enter an amount.' : '';
    return this.submitted() && this.amountValue() === null ? 'Enter an amount such as 12,500.' : '';
  });

  readonly descriptionError = computed(() =>
    this.submitted() && !this.description().trim() ? 'Enter a description.' : '',
  );

  /**
   * What the expense does to its category's budget, worked out from the loaded budget, so
   * it always matches the project and category chosen now.
   */
  readonly impact = computed<BudgetImpact | null>(() => {
    const categoryId = this.categoryId();
    if (!categoryId || !this.budgetReady()) return null;
    const category = this.leafCategories().find((c) => c.id === categoryId);
    if (!category) return null;
    const editing = this.expenseToEdit();
    const already =
      category.spent_amount -
      (editing && !editing.archived_at && editing.category_id === categoryId ? editing.amount : 0);
    const amount = this.amountValue() ?? 0;
    const projected = already + amount;
    const budgeted = category.budgeted_amount;
    if (budgeted <= 0) {
      return { tone: 'none', title: '', detail: `No budget is set for ${category.name}.` };
    }
    const figures = `${this.money(projected)} of ${this.money(budgeted)}`;
    if (projected > budgeted) {
      const title =
        already > budgeted
          ? `${category.name} is already over budget`
          : `This takes ${category.name} over budget`;
      return {
        tone: 'danger',
        title,
        detail: `${this.money(projected - budgeted)} over, ${figures}. You can still save it.`,
      };
    }
    if (projected >= budgeted * 0.9) {
      return {
        tone: 'warn',
        title: `${category.name} is near its budget`,
        detail: `${this.money(budgeted - projected)} left, ${figures}.`,
      };
    }
    return {
      tone: 'ok',
      title: '',
      detail: `${this.money(budgeted - projected)} left in ${category.name} after this, ${figures}.`,
    };
  });

  constructor() {
    effect(() => {
      const expense = this.expenseToEdit();
      if (expense) {
        untracked(() => {
          this.prefill(expense);
          this.showArchivedAttachments.set(false);
          this.cancelDeleteAttachment();
          void this.attachments.load(this.parentOf(expense.id));
        });
      }
    });
    effect(() => {
      const project = this.current();
      if (!project) return;
      untracked(() => this.loadProjectData(project));
    });
    effect(() => {
      if (!this.chooseProject() || this.chosenProjectId()) return;
      const first = this.projects.choices().find((p) => p.status === 'active');
      if (first) untracked(() => this.chosenProjectId.set(first.id));
    });
    effect(() => {
      if (this.isEditing() || !this.budgetReady()) return;
      const itemId = this.itemId();
      const vendorId = this.vendorId();
      if (!itemId && !vendorId) {
        if (untracked(this.suggestedFrom) === 'history') this.suggestedCategoryId.set(null);
        return;
      }
      void this.suggestCategory(itemId, vendorId);
    });
    queueMicrotask(() => {
      if (this.chooseProject()) void this.projects.loadChoices();
      if (this.items.choices().length === 0) void this.items.loadChoices();
      if (this.vendors.choices().length === 0) void this.vendors.loadChoices();
      if (this.people.choices().length === 0) void this.people.loadChoices();
    });
    inject(DestroyRef).onDestroy(() => this.debouncedDescription.cancel());
  }

  private loadProjectData(project: ProjectRead): void {
    if (this.budget.budget()?.project_id !== project.id) void this.budget.load(project.id);
    const agreements = this.agreements.agreements();
    if (agreements.length === 0 || agreements[0].project_id !== project.id) {
      void this.agreements.load(project.id);
    }
  }

  /** Category, agreement and item price are per project, so a new project clears them. */
  pickProject(projectId: string): void {
    if (projectId === this.chosenProjectId()) return;
    this.chosenProjectId.set(projectId);
    this.categoryId.set('');
    this.suggestedCategoryId.set(null);
    this.suggestedFrom.set(null);
    this.categoryExplicitlyCleared.set(false);
    this.agreementId.set('');
    this.lastPrice.set(null);
    const itemId = this.itemId();
    if (itemId) void this.pickItem(itemId);
    if (this.description().trim()) this.debouncedDescription.call(this.description());
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  money(minor: number): string {
    const project = this.current();
    return project ? formatMoney(minor, project.currency_code, project.currency_exponent) : '';
  }

  private get exponent(): number {
    return this.current()?.currency_exponent ?? 2;
  }

  categoryNote(): string {
    if (!this.categoryId()) {
      return 'No category selected. You can categorise this expense later.';
    }
    if (this.categoryId() !== this.suggestedCategoryId()) return '';
    return this.suggestedFrom() === 'description'
      ? 'Suggested from the description. You can leave it uncategorised.'
      : 'Suggested from past expenses.';
  }

  calculationNote(): string {
    const calculated = this.calculatedAmount();
    if (calculated === null) {
      return 'Quantity × unit rate calculates the amount.';
    }
    return `${this.quantity()} × ${this.money(this.unitRateMinor() ?? 0)} = ${this.money(calculated)}`;
  }

  priceIncreaseWarning(): string {
    const last = this.lastPrice();
    const rate = this.unitRateMinor();
    if (last === null || rate === null || last.unit_rate === 0 || rate <= last.unit_rate) {
      return '';
    }
    const above = Math.round(((rate - last.unit_rate) / last.unit_rate) * 100);
    return `${this.money(rate)} is ${above}% above the last price paid (${this.money(last.unit_rate)}).`;
  }

  payerNote(): string {
    const person = this.people.choices().find((p) => p.id === this.paidById());
    return person ? `Reduces the advance balance for ${person.name} on this project.` : '';
  }

  lastPriceWhere(): string {
    const last = this.lastPrice();
    if (last === null) return '';
    const source = last.vendor_name ? `from ${last.vendor_name}` : 'vendor not recorded';
    return `${source} on ${last.spent_on}`;
  }

  amountMinor(): number | null {
    return this.amountValue();
  }

  canSave(): boolean {
    const amount = this.amountMinor();
    return (
      !!this.current() && this.description().trim().length > 0 && amount !== null && amount >= 0
    );
  }

  onDescription(event: Event): void {
    const text = this.value(event);
    this.description.set(text);
    if (!this.isEditing()) this.debouncedDescription.call(text);
  }

  private async suggestFromDescription(text: string): Promise<void> {
    const project = this.current();
    if (!project || this.isEditing() || this.categoryId() || this.categoryExplicitlyCleared()) {
      return;
    }
    const categoryId = await this.expenses.suggestFromDescription(project.id, text);
    if (
      categoryId &&
      this.current()?.id === project.id &&
      this.description() === text &&
      !this.categoryId() &&
      !this.categoryExplicitlyCleared() &&
      this.leafCategories().some((c) => c.id === categoryId)
    ) {
      this.categoryId.set(categoryId);
      this.suggestedCategoryId.set(categoryId);
      this.suggestedFrom.set('description');
    }
  }

  async pickItem(itemId: string): Promise<void> {
    this.itemId.set(itemId);
    this.lastPrice.set(null);
    const project = this.current();
    if (!itemId || !project) return;
    const last = await this.items.lastPrice(project.id, itemId);
    if (this.itemId() !== itemId || this.current()?.id !== project.id) return;
    this.lastPrice.set(last);
    if (last && !this.unitRate().trim()) {
      const exponent = project.currency_exponent;
      this.unitRate.set((last.unit_rate / 10 ** exponent).toFixed(exponent));
    }
  }

  pickCategory(categoryId: string): void {
    this.categoryId.set(categoryId);
    this.suggestedCategoryId.set(null);
    this.suggestedFrom.set(null);
    this.categoryExplicitlyCleared.set(categoryId === '');
  }

  private async suggestCategory(itemId: string, vendorId: string): Promise<void> {
    const project = this.current();
    if (!project) return;
    const suggestion: CategorySuggestion | null = await this.expenses.suggestCategory(
      project.id,
      itemId || undefined,
      vendorId || undefined,
    );
    if (
      suggestion?.category_id &&
      this.current()?.id === project.id &&
      (!this.categoryId() || this.suggestedFrom() === 'description') &&
      !this.categoryExplicitlyCleared() &&
      itemId === this.itemId() &&
      vendorId === this.vendorId()
    ) {
      this.categoryId.set(suggestion.category_id);
      this.suggestedCategoryId.set(suggestion.category_id);
      this.suggestedFrom.set('history');
      this.categoryExplicitlyCleared.set(false);
    }
  }

  async addItem(): Promise<void> {
    const name = this.newItemName().trim();
    if (!name) return;
    const created = await this.items.add({ name, unit: this.newItemUnit().trim() || null });
    if (created) {
      this.newItemName.set('');
      this.newItemUnit.set('');
      this.addingItem.set(false);
      await this.pickItem(created.id);
    } else {
      this.toast.show(this.items.error() ?? 'Could not add the item.', 'error');
    }
  }

  async addVendor(): Promise<void> {
    const name = this.newVendorName().trim();
    if (!name) return;
    const created = await this.vendors.add({ name });
    if (created) {
      this.vendorId.set(created.id);
      this.newVendorName.set('');
      this.addingVendor.set(false);
    } else {
      this.toast.show(this.vendors.error() ?? 'Could not add the vendor.', 'error');
    }
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    void this.save(false);
  }

  private prefill(expense: ExpenseRead): void {
    const exponent = this.exponent;
    const major = (minor: number | null): string =>
      minor === null ? '' : (minor / 10 ** exponent).toFixed(exponent);

    this.description.set(expense.description);
    this.amount.set(major(expense.amount));
    this.spentOn.set(expense.spent_on);
    this.categoryId.set(expense.category_id ?? '');
    this.categoryExplicitlyCleared.set(expense.category_id === null);
    this.itemId.set(expense.item_id ?? '');
    this.agreementId.set(expense.agreement_id ?? '');
    this.vendorId.set(expense.vendor_id ?? '');
    this.paidById.set(expense.paid_by_id ?? '');
    this.quantity.set(expense.quantity === null ? '' : String(Number(expense.quantity)));
    this.unitRate.set(major(expense.unit_rate));
    this.costType.set(expense.cost_type ?? '');
    this.notes.set(expense.notes ?? '');
    this.moreOpen.set(
      !!expense.item_id ||
        !!expense.paid_by_id ||
        !!expense.agreement_id ||
        expense.quantity !== null ||
        !!expense.cost_type ||
        !!expense.notes,
    );
  }

  toggleOutstandingDelivery(on = !this.outstandingDelivery()): void {
    this.outstandingDelivery.set(on);
  }

  private parentOf(expenseId: string): AttachmentParent {
    return { attachedTo: 'expense', id: expenseId, projectId: this.current()?.id ?? '' };
  }

  fileUrl(file: AttachmentRead): string {
    return this.attachments.fileUrl(file.id);
  }

  isImage(file: AttachmentRead): boolean {
    return file.content_type.startsWith('image/');
  }

  fileNote(file: AttachmentRead): string {
    return `${this.attachments.formatSize(file.byte_size)} · stored on your server`;
  }

  selectedNote(file: File): string {
    return `${file.name} · ${this.attachments.formatSize(file.size)}`;
  }

  openFilePicker(): void {
    this.fileInput().nativeElement.click();
  }

  removeSelected(file: File): void {
    this.selectedFiles.update((files) => files.filter((f) => f !== file));
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    void this.takeFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    await this.takeFiles(files);
  }

  private async takeFiles(files: File[]): Promise<void> {
    if (!files.length) return;
    const existing = this.expenseToEdit();
    if (!existing) {
      this.selectedFiles.update((current) => [...current, ...files]);
      return;
    }
    const parent = this.parentOf(existing.id);
    const attached: string[] = [];
    for (const file of files) {
      const added = await this.attachments.add(parent, file);
      if (!added) {
        this.toast.show(this.attachments.error() ?? `Could not attach ${file.name}.`, 'error');
        continue;
      }
      attached.push(added.filename);
    }
    if (attached.length === 1) {
      this.toast.show(`${attached[0]} attached.`);
    } else if (attached.length > 1) {
      this.toast.show(`${attached.length} files attached.`);
    }
  }

  async archiveAttachment(file: AttachmentRead): Promise<void> {
    const existing = this.expenseToEdit();
    if (!existing) return;
    await this.attachments.archive(this.parentOf(existing.id), file.id);
    this.lastArchived.set(file);
    this.toast.show('Attachment archived. The expense is unchanged.', 'success', {
      action: { label: 'Undo', run: () => void this.restoreAttachment(file) },
    });
  }

  async setShowArchivedAttachments(on: boolean): Promise<void> {
    this.showArchivedAttachments.set(on);
    this.cancelDeleteAttachment();
    const existing = this.expenseToEdit();
    if (existing) await this.attachments.load(this.parentOf(existing.id), on);
  }

  async restoreAttachment(file: AttachmentRead): Promise<void> {
    const existing = this.expenseToEdit();
    if (!existing) return;
    const restored = await this.attachments.restore(this.parentOf(existing.id), file.id);
    if (this.lastArchived()?.id === file.id) this.lastArchived.set(null);
    this.toast.show(
      restored
        ? `${restored.filename} restored.`
        : (this.attachments.error() ?? 'Could not restore the attachment.'),
      restored ? 'success' : 'error',
    );
  }

  requestDeleteAttachment(id: string): void {
    this.pendingDeleteAttachment.set(id);
    this.deleteAttachmentText.set('');
  }

  cancelDeleteAttachment(): void {
    this.pendingDeleteAttachment.set(null);
    this.deleteAttachmentText.set('');
  }

  canConfirmDeleteAttachment(): boolean {
    return isDeleteConfirmed(this.deleteAttachmentText());
  }

  async deleteAttachmentPermanently(file: AttachmentRead): Promise<void> {
    const existing = this.expenseToEdit();
    if (!existing || !this.canConfirmDeleteAttachment()) return;
    await this.attachments.delete(this.parentOf(existing.id), file.id);
    this.cancelDeleteAttachment();
    this.toast.show(`${file.filename} deleted permanently.`);
  }

  async restoreLastArchived(): Promise<void> {
    const archived = this.lastArchived();
    if (archived) await this.restoreAttachment(archived);
  }

  /** Moves focus to the first field with an error, so a keyboard user lands on it. */
  private focusFirstError(): void {
    queueMicrotask(() => {
      const field = (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>(
        '[aria-invalid="true"]',
      );
      field?.focus();
    });
  }

  async save(another: boolean): Promise<void> {
    // Ignores repeat submits, such as a double tap, while a save is in progress.
    if (this.submitting() || this.expenses.saving()) return;
    this.submitted.set(true);
    const project = this.current();
    const amount = this.amountMinor();
    if (!this.canSave() || amount === null || !project) {
      this.focusFirstError();
      return;
    }
    this.submitting.set(true);
    try {
      const calculated = this.calculatedAmount();
      const body = {
        description: this.description().trim(),
        amount: calculated === null ? amount : null,
        spent_on: this.spentOn() || null,
        category_id:
          this.categoryId() ||
          (this.pendingExpense && !this.categoryExplicitlyCleared()
            ? this.pendingExpense.category_id
            : null),
        item_id: this.itemId() || null,
        vendor_id: this.vendorId() || null,
        agreement_id: this.agreementId() || null,
        paid_by_id: this.paidById() || null,
        quantity: this.quantityValue(),
        unit_rate: this.unitRateMinor(),
        cost_type: (this.costType() as CostType) || null,
        notes: this.notes().trim() || null,
      };
      const impact = this.impact();

      this.saveError.set('');
      const creating = !this.isEditing();
      const existing = this.expenseToEdit() ?? this.pendingExpense;
      const saved = existing
        ? await this.expenses.update(project.id, existing.id, body)
        : await this.expenses.add(project.id, {
            ...body,
            auto_categorize: !this.categoryExplicitlyCleared(),
          });

      if (!saved) {
        this.toast.show(this.expenses.error() ?? 'Could not save that expense.', 'error');
        return;
      }

      if (creating) this.pendingExpense = saved;
      if (creating && this.selectedFiles().length) {
        const failed: File[] = [];
        for (const file of this.selectedFiles()) {
          const added = await this.attachments.add(this.parentOf(saved.id), file);
          if (!added) failed.push(file);
        }
        this.selectedFiles.set(failed);
        if (failed.length) {
          this.saveError.set(
            failed.length === 1
              ? 'Expense saved. Attachment could not be uploaded. Retry Save to upload it.'
              : `Expense saved. ${failed.length} attachments could not be uploaded. Retry Save to upload them.`,
          );
          this.saved.emit();
          return;
        }
      }

      if (creating && this.outstandingDelivery()) {
        const delivery = await this.deliveries.add(project.id, {
          expense_id: saved.id,
          description: this.deliveryDescription().trim() || null,
          expected: this.deliveryExpected().trim() || null,
        });
        if (!delivery) {
          this.saveError.set(
            'Expense saved. Outstanding delivery could not be recorded. Retry Save to record it.',
          );
          this.saved.emit();
          return;
        }
        this.outstandingDelivery.set(false);
      }

      void this.budget.load(project.id, false, true);
      if (creating) {
        this.expenses.markSaved(saved);
        this.toast.show('Expense Saved', 'success', {
          detail: this.savedDetail(saved, impact),
          action: { label: 'Undo', run: () => void this.undo(saved, project) },
        });
        this.reset();
      } else {
        this.toast.show('Expense Updated', 'success', { detail: `${saved.description} updated.` });
      }
      this.submitted.set(false);
      this.saved.emit();
      if (!another || !creating) this.closed.emit();
    } finally {
      this.submitting.set(false);
    }
  }

  private savedDetail(saved: ExpenseRead, impact: BudgetImpact | null): string {
    const name = saved.category_id && this.budget.categoryNames().get(saved.category_id);
    if (!name) return 'Uncategorised for now';
    if (impact && saved.category_id === this.categoryId()) {
      const category = this.leafCategories().find((c) => c.id === saved.category_id);
      if (category && category.budgeted_amount > 0) {
        const projected = category.spent_amount + saved.amount;
        const left = category.budgeted_amount - projected;
        return left < 0
          ? `${name} now ${this.money(-left)} over`
          : `${name} has ${this.money(left)} left`;
      }
    }
    return `Added to ${name}`;
  }

  /** Undo uses the reversible archive, never a permanent delete. */
  private async undo(expense: ExpenseRead, project: ProjectRead): Promise<void> {
    try {
      await this.expenses.archive(project.id, expense.id);
    } catch {
      this.toast.show(`Could not undo. ${expense.description} is still saved.`, 'error');
      return;
    }
    if (this.expenses.lastSaved()?.id === expense.id) this.expenses.markSaved(null);
    void this.budget.load(project.id, false, true);
    this.toast.show('Expense Removed', 'success', {
      detail: `${expense.description} was archived. Show Archived to restore it.`,
    });
  }

  private reset(): void {
    this.pendingExpense = null;
    this.saveError.set('');
    this.categoryId.set('');
    this.vendorId.set('');
    this.agreementId.set('');
    this.paidById.set('');
    this.costType.set('');
    this.spentOn.set(isoDay());
    this.pickingDate.set(false);
    this.addingItem.set(false);
    this.addingVendor.set(false);
    this.newItemName.set('');
    this.newItemUnit.set('');
    this.newVendorName.set('');
    this.lastArchived.set(null);
    this.fileInput().nativeElement.value = '';
    this.description.set('');
    this.amount.set('');
    this.quantity.set('');
    this.unitRate.set('');
    this.notes.set('');
    this.itemId.set('');
    this.lastPrice.set(null);
    this.suggestedCategoryId.set(null);
    this.suggestedFrom.set(null);
    this.categoryExplicitlyCleared.set(false);
    this.outstandingDelivery.set(false);
    this.deliveryDescription.set('');
    this.deliveryExpected.set('');
    this.selectedFiles.set([]);
    this.debouncedDescription.cancel();
  }
}
