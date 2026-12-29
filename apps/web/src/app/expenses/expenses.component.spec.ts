import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ExpenseRead, ProjectRead, CategoryRead } from '@setout/api-client';
import { BudgetService } from '../budget/budget.service';
import { ToastService } from '../toast.service';
import { ItemService } from '../items/item.service';
import { PersonService } from '../people/person.service';
import { VendorService } from '../vendors/vendor.service';
import { AgreementService } from '../agreements/agreement.service';
import { DeliveryService } from '../deliveries/delivery.service';
import { ExpenseService, UNCATEGORISED, type ExpenseFilters } from './expense.service';
import { ExpensesComponent } from './expenses.component';

function expense(id: string, overrides: Partial<ExpenseRead> = {}): ExpenseRead {
  return {
    id,
    project_id: 'p1',
    category_id: null,
    item_id: null,
    vendor_id: null,
    agreement_id: null,
    paid_by_id: null,
    spent_on: '2026-08-01',
    description: 'Cement',
    quantity: null,
    unit_rate: null,
    amount: 10_000_00,
    attachment_count: 0,
    cost_type: 'material',
    notes: null,
    created_at: '2026-08-01T00:00:00Z',
    updated_at: '2026-08-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

function category(id: string, name: string, isGroup = false): CategoryRead {
  return {
    id,
    project_id: 'p1',
    code: null,
    name,
    parent_id: null,
    sort_order: 0,
    is_group: isGroup,
    budgeted_amount: 0,
    own_budgeted_amount: 0,
    spent_amount: 0,
    own_spent_amount: 0,
    expense_count: 0,
    own_expense_count: 0,
    created_at: '2026-08-01T00:00:00Z',
    updated_at: '2026-08-01T00:00:00Z',
    archived_at: null,
  };
}

const categoryVersion = signal(0);

describe('ExpensesComponent', () => {
  const project: ProjectRead = {
    id: 'p1',
    name: 'Jacaranda Close',
    currency_code: 'NGN',
    currency_exponent: 2,
    land_id: null,
    land_name: null,
    notes: null,
    budgeted_amount: 0,
    spent_amount: 15_000_00,
    status: 'active',
    created_at: '2026-08-01T00:00:00Z',
    updated_at: '2026-08-01T00:00:00Z',
    archived_at: null,
  };

  let expenses: ExpenseRead[];
  let uncategorised: ExpenseRead[];
  let categories: CategoryRead[];
  let assigned: { projectId: string; body: { expense_ids: string[]; category_id: string } } | null;
  let loaded: string[];
  let uncategorisedPages: number[];
  let toasts: { message: string; type: string }[];
  let assignResult: number | null;
  let includeArchivedRequests: boolean[];
  let monthLoads: string[];
  let archiveCalls: string[];
  let restoreCalls: string[];
  let toastOptions: { action?: { label: string; run: () => void } }[];

  function renderFixture(filters: ExpenseFilters = {}) {
    expenses = [expense('e1'), expense('e2', { description: 'Sand' })];
    uncategorised = [...expenses];
    categories = [category('s1', 'Concrete foundation')];
    assigned = null;
    loaded = [];
    uncategorisedPages = [];
    toasts = [];
    assignResult = 2;
    includeArchivedRequests = [];
    monthLoads = [];
    archiveCalls = [];
    restoreCalls = [];
    toastOptions = [];

    const expenseService = {
      expenses: () => expenses,
      status: () => 'ready',
      categoryStatus: () => 'ready',
      total: () => expenses.length,
      totalAmount: () => 20_000_00,
      months: () => ({
        project_id: 'p1',
        currency_code: 'NGN',
        currency_exponent: 2,
        highest_month: '2026-08',
        total_amount: 30_000_00,
        months: [
          { month: '2026-06', amount: 10_000_00, expense_count: 1, categories: [] },
          { month: '2026-07', amount: 10_000_00, expense_count: 1, categories: [] },
          { month: '2026-08', amount: 20_000_00, expense_count: 2, categories: [] },
        ],
      }),
      monthsStatus: () => 'ready',
      loadMonths: async () => undefined,
      monthGroup: (_p: string, month: string) =>
        month === '2026-08' ? { rows: expenses, total: 2, amount: 20_000_00, page: 1 } : undefined,
      monthGroupStatus: () => 'ready',
      resetMonthGroups: () => undefined,
      loadMonthGroup: async (_p: string, month: string) => void monthLoads.push(month),
      lastSaved: () => null,
      markSaved: () => undefined,
      page: () => 1,
      categoryPage: (_p: string, id: string) =>
        id === UNCATEGORISED
          ? {
              rows: uncategorised,
              total: uncategorised.length,
              page: uncategorisedPages.at(-1) ?? 1,
            }
          : undefined,
      summary: () => ({
        project_id: 'p1',
        currency_code: 'NGN',
        currency_exponent: 2,
        budgeted_amount: 0,
        spent_amount: 15_000_00,
        uncategorised_amount: 15_000_00,
        uncategorised_count: 2,
        archived_count: 0,
        variance_percent: null,
      }),
      saving: () => false,
      error: () => null,
      load: async (projectId: string, filters: { includeArchived?: boolean } = {}) => {
        loaded.push(projectId);
        includeArchivedRequests.push(filters.includeArchived ?? false);
      },
      get: async (expenseId: string) => expense(expenseId),
      goTo: async (projectId: string) => void loaded.push(projectId),
      loadForCategory: async (projectId: string, categoryId: string, page = 1) => {
        loaded.push(projectId);
        uncategorisedPages.push(page);
      },
      categorise: async (
        projectId: string,
        body: { expense_ids: string[]; category_id: string },
      ) => {
        assigned = { projectId, body };
        return assignResult;
      },
      archive: async (_p: string, id: string) => void archiveCalls.push(id),
      restore: async (_p: string, id: string) => void restoreCalls.push(id),
      delete: async () => undefined,
    };

    const budgetService = {
      categories: () => (categoryVersion(), categories),
      categoryNames: () => (categoryVersion(), new Map(categories.map((c) => [c.id, c.name]))),
      status: () => 'ready',
      load: async () => undefined,
    };

    const choices = {
      choices: () => [{ id: 'n1', name: 'Ngozi Okafor' }],
      choicesTotal: () => 0,
      choicesHasMore: () => false,
      choicesLoading: () => false,
      loadChoices: async () => undefined,
      loadMoreChoices: async () => undefined,
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ExpensesComponent],
      providers: [
        provideRouter([]),
        { provide: ExpenseService, useValue: expenseService },
        { provide: BudgetService, useValue: budgetService },
        { provide: VendorService, useValue: choices },
        { provide: PersonService, useValue: choices },
        { provide: ItemService, useValue: choices },
        {
          provide: AgreementService,
          useValue: {
            agreements: () => [],
            load: async () => undefined,
            advances: () => [{ project_id: 'p1', person_id: 'n1', archived_at: null }],
            loadAdvances: async () => undefined,
          },
        },
        {
          provide: DeliveryService,
          useValue: {
            outstanding: () => ({ rows: [], total: 0, outstandingAmount: 0 }),
            loadOutstanding: async () => undefined,
          },
        },
        {
          provide: ToastService,
          useValue: {
            show: (message: string, type = 'success', options = {}) => {
              toasts.push({ message, type });
              toastOptions.push(options);
            },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ExpensesComponent);
    fixture.componentRef.setInput('project', project);
    fixture.componentRef.setInput('filters', filters);
    fixture.detectChanges();
    return fixture;
  }

  function render(filters: ExpenseFilters = {}) {
    return renderFixture(filters).componentInstance;
  }

  it('loads expenses and budget for the project', async () => {
    render();
    await Promise.resolve();
    expect(loaded).toContain('p1');
  });

  it('reloads with archived expenses when Show archived is on', async () => {
    const component = render();
    component.startAssigning();

    component.setIncludeArchived(true);
    TestBed.tick();

    expect(component.includeArchived()).toBe(true);
    expect(includeArchivedRequests).toContain(true);
    // Bulk assignment applies only to active rows, so it closes when archived rows are shown.
    expect(component.assigning()).toBe(false);
  });

  it('starts bulk assignment and loads the uncategorised list', async () => {
    const component = render();
    component.startAssigning();

    expect(component.assigning()).toBe(true);
    expect(loaded).toContain('p1');
    expect(uncategorisedPages).toContain(1);
  });

  it('selects and deselects individual expenses', () => {
    const component = render();
    component.startAssigning();

    component.toggleOne('e1');
    expect(component.selected().has('e1')).toBe(true);
    expect(component.selectedCount()).toBe(1);

    component.toggleOne('e1');
    expect(component.selected().has('e1')).toBe(false);
  });

  it('selects all visible uncategorised expenses', () => {
    const component = render();
    component.startAssigning();

    component.toggleAll();
    expect(component.allSelected()).toBe(true);
    expect(component.selectedCount()).toBe(2);

    component.toggleAll();
    expect(component.allSelected()).toBe(false);
    expect(component.selectedCount()).toBe(0);
  });

  it('assigns selected expenses to the chosen category', async () => {
    const component = render();
    component.startAssigning();
    component.toggleOne('e1');
    component.bulkCategoryId.set('s1');

    await component.assignSelected();

    expect(assigned?.body).toEqual({ expense_ids: ['e1'], category_id: 's1' });
    expect(toasts[0].type).toBe('success');
  });

  it('does not assign when no category is chosen', async () => {
    const component = render();
    component.startAssigning();
    component.toggleOne('e1');

    await component.assignSelected();

    expect(assigned).toBeNull();
  });

  it('shows an error when bulk assignment fails', async () => {
    const component = render();
    assignResult = null;
    component.startAssigning();
    component.toggleOne('e1');
    component.bulkCategoryId.set('s1');

    await component.assignSelected();

    expect(assigned?.body).toEqual({ expense_ids: ['e1'], category_id: 's1' });
    expect(toasts[0].type).toBe('error');
  });

  it('stops assigning when no uncategorised expenses remain', async () => {
    const component = render();
    uncategorised = [];
    component.startAssigning();
    component.toggleOne('e1');
    component.bulkCategoryId.set('s1');

    await component.assignSelected();

    expect(component.assigning()).toBe(false);
  });

  it('offers only leaf categories in the bulk assignment picker', () => {
    const component = render();
    categories = [category('s1', 'Structure', true), category('s2', 'Blockwork')];
    categoryVersion.update((v) => v + 1);

    expect(component.assignableCategories().map((s) => s.id)).toEqual(['s2']);
  });

  it('opens the edit drawer when openExpenseId is set', async () => {
    const fixture = renderFixture();
    fixture.componentRef.setInput('openExpenseId', 'e99');
    fixture.detectChanges();
    await Promise.resolve();

    expect(fixture.componentInstance.drawerOpen()).toBe(true);
    expect(fixture.componentInstance.editingExpense()?.id).toBe('e99');
  });

  it('does not trigger a duplicate load on save or bulk assignment', async () => {
    const component = render();
    await Promise.resolve();
    const callsBeforeSave = loaded.length;

    component.onSaved();
    expect(loaded.length).toBe(callsBeforeSave);

    component.startAssigning();
    const callsBeforeAssign = loaded.length;
    component.toggleOne('e1');
    component.bulkCategoryId.set('s1');
    await component.assignSelected();
    expect(loaded.length).toBe(callsBeforeAssign);
  });

  it('groups expenses by month, newest first, and collapses older months', () => {
    const fixture = renderFixture();
    const component = fixture.componentInstance;

    const months = component.months();
    expect(months.map((m) => m.month)).toEqual(['2026-08', '2026-07', '2026-06']);
    expect(months.map((m) => m.open)).toEqual([true, true, false]);
    expect(component.monthLine(months[0])).toBe('2 expenses · ₦20,000');
    expect(monthLoads).toContain('2026-07');
    expect(monthLoads).not.toContain('2026-06');

    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('August 2026');
    expect(text).toContain('Show');
    const list = (fixture.nativeElement as HTMLElement).querySelector('.expenses');
    expect(list?.textContent).not.toContain('New Expense');
  });

  it('loads a collapsed month when it is shown', () => {
    const component = render();
    component.setMonthOpen(component.months()[2], true);
    TestBed.tick();

    expect(monthLoads).toContain('2026-06');
  });

  it('flags uncategorised rows with Choose Category', () => {
    const fixture = renderFixture();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('tr.flag').length).toBe(2);
    expect(element.textContent).toContain('Choose Category');
  });

  it('archives without confirmation and restores on Undo', async () => {
    const component = render();

    await component.archive(expense('e1'));

    expect(archiveCalls).toEqual(['e1']);
    expect(toasts.at(-1)?.message).toBe('Expense Archived');
    const undo = toastOptions.at(-1)?.action;
    expect(undo?.label).toBe('Undo');
    undo?.run();
    await Promise.resolve();
    expect(restoreCalls).toEqual(['e1']);
  });

  it('writes the row detail line the way the list reads it', () => {
    const component = render();

    expect(component.detailLine(expense('e3', { paid_by_id: 'n1', cost_type: 'fixed' }))).toBe(
      'Paid by Ngozi Okafor from advance · Fixed · no receipt',
    );
    expect(
      component.detailLine(
        expense('e4', { category_id: 's1', quantity: '12', unit_rate: 9_500_00 }),
      ),
    ).toBe('12 × ₦9,500');
    expect(component.detailLine(expense('e5', { category_id: 's1' }))).toBe('Material');
  });

  it('says today for an expense saved with today as its date', () => {
    const component = render();
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');

    expect(component.savedDay(today)).toBe('today');
    expect(component.savedDay('2020-08-01')).toBe('1 Aug');
  });
});
