import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { BudgetItemRead, ProjectRead, CategoryRead } from '@setout/api-client';
import { ToastService, type ToastOptions } from '../toast.service';
import { BudgetComponent, categoryUsage, setDay } from './budget.component';
import { BudgetService } from './budget.service';

const project: ProjectRead = {
  id: 'p1',
  name: 'Jacaranda Close, Ewuru',
  currency_code: 'NGN',
  currency_exponent: 2,
  land_id: null,
  land_name: null,
  budgeted_amount: 0,
  spent_amount: 0,
  status: 'active',
  notes: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  archived_at: null,
};

function category(over: Partial<CategoryRead> = {}): CategoryRead {
  return {
    id: 's1',
    project_id: 'p1',
    code: null,
    name: 'Concrete foundation',
    parent_id: null,
    sort_order: 0,
    is_group: false,
    budgeted_amount: 0,
    own_budgeted_amount: 0,
    spent_amount: 0,
    own_spent_amount: 0,
    expense_count: 0,
    own_expense_count: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...over,
  };
}

function item(over: Partial<BudgetItemRead> = {}): BudgetItemRead {
  return {
    id: 'i1',
    category_id: 's1',
    description: 'Blocks',
    budgeted_amount: 100_00,
    cost_type: null,
    set_at: '2026-01-01T00:00:00Z',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...over,
  };
}

describe('BudgetComponent', () => {
  let added: unknown[];
  let addedCategories: unknown[];
  let updated: unknown[];
  let archived: unknown[];
  let restored: unknown[];
  let toasts: { message: string; type: string; options?: ToastOptions }[];
  let loadedItems: string[];

  function render(categories: CategoryRead[], items: BudgetItemRead[]) {
    added = [];
    loadedItems = [];
    addedCategories = [];
    updated = [];
    archived = [];
    restored = [];
    toasts = [];
    const budget = {
      budget: () => ({
        item_summaries: items.length
          ? {
              s1: {
                item_count: items.length,
                first_item_id: items[0].id,
                set_at: items[0].set_at,
                changed_at: null,
              },
            }
          : {},
      }),
      categories: () => categories,
      items: () => ({ s1: items }),
      presetNames: () => [],
      budgetedTotal: () => categories.reduce((t, s) => t + s.own_budgeted_amount, 0),
      error: () => null,
      status: () => 'ready',
      itemStatus: () => 'ready',
      loading: () => false,
      load: async () => undefined,
      loadItems: async (id: string) => {
        loadedItems.push(id);
      },
      loadPresets: async () => undefined,
      addCategory: async (...args: unknown[]) => {
        addedCategories.push(args);
        return true;
      },
      addItem: async (...args: unknown[]) => void added.push(args),
      updateItem: async (...args: unknown[]) => void updated.push(args),
      archiveItem: async (...args: unknown[]) => void archived.push(args),
      restoreItem: async (...args: unknown[]) => {
        restored.push(args);
        return true;
      },
      archiveCategory: async (...args: unknown[]) => {
        archived.push(args);
        return true;
      },
      restoreCategory: async (...args: unknown[]) => {
        restored.push(args);
        return true;
      },
      renameCategory: async () => true,
      deleteItem: async () => true,
      deleteCategory: async () => true,
    };
    const toast = {
      show: (message: string, type = 'success', options?: ToastOptions) =>
        toasts.push({ message, type, options }),
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [BudgetComponent],
      providers: [
        provideRouter([]),
        { provide: BudgetService, useValue: budget },
        { provide: ToastService, useValue: toast },
      ],
    });
    const fixture = TestBed.createComponent(BudgetComponent);
    fixture.componentRef.setInput('project', project);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('adds a subcategory under the category it was started from', async () => {
    const component = render([category()], []);
    component.startSubcategory(category());
    component.subcategoryName.set('Blinding');
    await component.addSubcategory(category());

    expect(addedCategories).toEqual([['p1', { name: 'Blinding', parent_id: 's1' }]]);
    expect(toasts.at(-1)?.message).toBe('Blinding added under Concrete foundation.');
    expect(component.subcategoryFor()).toBeNull();
  });

  it('adds a top-level category from the name box', async () => {
    const component = render([], []);
    component.newCategoryName.set('Roofing');
    await component.addCategory();

    expect(addedCategories).toEqual([['p1', { name: 'Roofing', parent_id: null }]]);
    expect(component.newCategoryName()).toBe('');
  });

  it('nests subcategories under their parent', () => {
    const parent = category({ id: 'g1', name: 'Structure', is_group: true });
    const child = category({ id: 's2', name: 'Walls', parent_id: 'g1' });
    const component = render([parent, child, category()], []);

    expect(component.topLevel().map((c) => c.id)).toEqual(['g1', 's1']);
    expect(component.childrenOf(parent).map((c) => c.id)).toEqual(['s2']);
  });

  it('archives a budget item without asking and offers Undo', async () => {
    const component = render([category()], [item()]);
    await component.archiveItem(category(), item());

    expect(archived).toEqual([['p1', 's1', 'i1', false]]);
    const action = toasts.at(-1)?.options?.action;
    expect(action?.label).toBe('Undo');
    action?.run();
    await Promise.resolve();
    expect(restored).toEqual([['p1', 's1', 'i1', false]]);
  });

  it('archives a category and restores it from the toast', async () => {
    const component = render([category()], []);
    await component.archiveCategory(category());

    expect(toasts.at(-1)?.message).toBe('Concrete foundation archived.');
    toasts.at(-1)?.options?.action?.run();
    await Promise.resolve();
    expect(restored).toEqual([['p1', 's1', false]]);
  });

  it('keeps item inputs to the category they were typed in', () => {
    const other = category({ id: 's2', name: 'Roofing' });
    const component = render([category(), other], []);
    component.setDraft(category(), 'amount', '500');

    expect(component.draftFor(category()).amount).toBe('500');
    expect(component.draftFor(other).amount).toBe('');
    expect(component.canAddItem(other)).toBe(false);
  });

  it('summarises totals across active categories and items', () => {
    const component = render([category({ own_budgeted_amount: 100_00 })], [item()]);
    expect(component.totalsLine()).toBe('1 category · 1 budget item');
  });

  it('marks usage over 100% as over and 90% or more as near', () => {
    expect(categoryUsage(100, 134)).toMatchObject({ label: '134%', level: 'over', width: 100 });
    expect(categoryUsage(100, 97)).toMatchObject({ label: '97%', level: 'near' });
    expect(categoryUsage(100, 90)).toMatchObject({ level: 'near' });
    expect(categoryUsage(100, 85)).toMatchObject({ label: '85%', level: 'ok', width: 85 });
    expect(categoryUsage(0, 0)).toMatchObject({ label: '0%', level: 'ok' });
    expect(categoryUsage(0, 50)).toMatchObject({ label: 'No budget', level: 'over' });
  });

  it('shows the spent amount only once a category is open', () => {
    const spent = category({ spent_amount: 50_000_00 });
    const component = render([spent], [item()]);
    expect(component.summaryLine(spent, false)).toBe('1 item');
    expect(component.summaryLine(spent, true)).toContain('spent');
  });

  it('does not ask the server for the items of an archived category', async () => {
    const archivedCategory = category({ archived_at: '2026-11-01T00:00:00Z' });
    const component = render([archivedCategory], []);
    await component.toggleCategory(archivedCategory);
    expect(component.isOpen(archivedCategory)).toBe(true);
    expect(loadedItems).toEqual([]);
  });

  it('writes the day a budget was set with the month in full', () => {
    const today = new Date(2026, 11, 29);
    expect(setDay('2026-10-01T09:00:00', today)).toBe('1 October');
    expect(setDay('2025-10-01T09:00:00', today)).toBe('1 October 2025');
  });

  it('adds a budget item to the category', async () => {
    const component = render([category()], []);
    component.setDraft(category(), 'description', '600 nine inch blocks');
    component.setDraft(category(), 'amount', '150000');
    expect(component.canAddItem(category())).toBe(true);

    await component.addItem(category());
    expect(added[0]).toEqual(['p1', 's1', '600 nine inch blocks', 15_000_000, null, false]);
    expect(component.itemDescription()).toBe('');
  });

  it('sets the cost type on a budget item and resets it afterwards', async () => {
    const component = render([category()], []);
    component.setDraft(category(), 'description', 'Block work');
    component.setDraft(category(), 'amount', '150000');
    component.setDraft(category(), 'costType', 'labour');

    await component.addItem(category());

    expect(added[0]).toEqual(['p1', 's1', 'Block work', 15_000_000, 'labour', false]);
    expect(component.itemCostType()).toBe('');
  });

  it('names the first item after its category when the name is left blank', async () => {
    const component = render([category()], []);
    component.setDraft(category(), 'amount', '11000');
    expect(component.canAddItem(category())).toBe(true);
    await component.addItem(category());
    expect(added[0]).toEqual(['p1', 's1', 'Concrete foundation', 1_100_000, null, false]);
  });

  it('needs a name once the category has items', () => {
    const component = render([category({ own_budgeted_amount: 100_00 })], [item()]);
    component.setDraft(category(), 'amount', '1000');
    expect(component.canAddItem(category())).toBe(false);
  });

  it('does not add a budget item without an amount', () => {
    const component = render([category()], []);
    component.setDraft(category(), 'description', 'Blocks');
    component.setDraft(category(), 'amount', 'abc');
    expect(component.canAddItem(category())).toBe(false);
  });

  it('adds a second budget item without replacing the first', async () => {
    const component = render([category({ own_budgeted_amount: 100_00 })], [item()]);
    component.setDraft(category(), 'description', 'Cement');
    component.setDraft(category(), 'amount', '50');
    await component.addItem(category({ own_budgeted_amount: 100_00 }));

    expect(added.length).toBe(1);
    expect(updated.length).toBe(0);
  });
});
