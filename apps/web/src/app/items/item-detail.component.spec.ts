import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import type { ItemPricePoint, ItemPriceSeries, ItemPrices, ItemRead } from '@setout/api-client';
import { ChangeService } from '../changes/change.service';
import { ToastService } from '../toast.service';
import { ItemDetailComponent } from './item-detail.component';
import type { RecordExpense } from '../vendors/record-expenses';
import { ItemService } from './item.service';

function expense(overrides: Partial<RecordExpense> = {}): RecordExpense {
  return {
    id: 'e3',
    project_id: 'p1',
    project_name: 'Jacaranda Close, Ewuru',
    currency_code: 'NGN',
    currency_exponent: 2,
    description: '480 six inch blocks',
    amount: 110_400_00,
    quantity: '480.000',
    unit_rate: 230_00,
    spent_on: '2026-03-05',
    item_id: 'i1',
    vendor_id: 'v1',
    paid_by_id: null,
    category_id: null,
    agreement_id: null,
    cost_type: null,
    notes: null,
    attachment_count: 0,
    created_at: '2026-03-05T00:00:00Z',
    updated_at: '2026-03-05T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

function point(id: string, day: string, rate: number, overrides: Partial<ItemPricePoint> = {}) {
  return {
    expense_id: id,
    spent_on: day,
    unit_rate: rate,
    quantity: '1.000',
    project_id: 'p1',
    project_name: 'Jacaranda Close, Ewuru',
    vendor_id: 'v1',
    vendor_name: 'Segun Blocks Owode',
    ...overrides,
  } as ItemPricePoint;
}

function series(overrides: Partial<ItemPriceSeries> = {}): ItemPriceSeries {
  return {
    currency_code: 'NGN',
    currency_exponent: 2,
    count: 3,
    points_total: 3,
    first_price: 200_00,
    first_paid_on: '2026-01-05',
    last_price: 230_00,
    last_paid_on: '2026-03-05',
    lowest_price: 200_00,
    highest_price: 230_00,
    change_percent: 15.0,
    points: [
      point('e1', '2026-01-05', 200_00),
      point('e2', '2026-02-05', 210_00),
      point('e3', '2026-03-05', 230_00),
    ],
    ...overrides,
  };
}

function itemRead(overrides: Partial<ItemRead> = {}): ItemRead {
  return {
    id: 'i1',
    name: 'Six inch blocks',
    unit: 'each',
    notes: null,
    purchase_count: 3,
    prices: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

const changeServiceStub = {
  forTarget: () => ({ rows: [], total: 0, loading: false }),
  status: () => 'ready',
  load: async () => undefined,
  loadMore: async () => undefined,
};

describe('ItemDetailComponent', () => {
  let archived: string[];
  let restored: string[];
  let deleted: string[];
  let navigations: unknown[][];
  let toastActions: { label: string; run: () => void }[];

  async function render(
    prices: ItemPrices | null,
    current: ItemRead | null = itemRead(),
    expenses: RecordExpense[] | null = [expense()],
  ) {
    archived = [];
    restored = [];
    deleted = [];
    navigations = [];
    toastActions = [];
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ItemDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ItemService,
          useValue: {
            get: async () => (prices ? current : null),
            prices: async () => prices,
            expenses: async () => expenses,
            saving: () => false,
            error: () => null,
            archive: async (id: string) => void archived.push(id),
            restore: async (id: string) => void restored.push(id),
            delete: async (id: string) => void deleted.push(id),
          },
        },
        { provide: ChangeService, useValue: changeServiceStub },
        {
          provide: ToastService,
          useValue: {
            show: (...args: [string, string?, { action?: (typeof toastActions)[0] }?]) => {
              const action = args[2]?.action;
              if (action) {
                toastActions.push(action);
              }
            },
          },
        },
      ],
    });
    TestBed.inject(Router).navigate = (...args: unknown[]) => {
      navigations.push(args);
      return Promise.resolve(true);
    };
    const fixture = TestBed.createComponent(ItemDetailComponent);
    fixture.componentRef.setInput('id', 'i1');
    fixture.detectChanges();
    const component = fixture.componentInstance;
    await component.load();
    return component;
  }

  function prices(overrides: Partial<ItemPrices> = {}): ItemPrices {
    return {
      item_id: 'i1',
      name: 'Six inch blocks',
      unit: 'each',
      series: [series()],
      ...overrides,
    };
  }

  it('loads the price history', async () => {
    const component = await render(prices());
    expect(component.series().length).toBe(1);
    expect(component.loading()).toBe(false);
  });

  it('describes each purchase by quantity and unit rate, with its date and vendor', async () => {
    const component = await render(prices());
    expect(component.purchaseLine(expense())).toBe('480 six inch blocks · 480 × ₦230');
    expect(component.purchaseDetail(expense())).toBe('5 Mar 2026 · Segun Blocks Owode');
    expect(component.expenseMoney(expense())).toContain('110,400');
  });

  it('falls back to the date for a purchase without a unit rate', async () => {
    const component = await render(prices());
    const line = component.purchaseLine(expense({ id: 'e9', unit_rate: null, quantity: null }));
    expect(line).toContain('480 six inch blocks · 5 Mar');
    expect(component.purchaseDetail(expense({ id: 'e9' }))).toBe('5 Mar 2026');
  });

  it('shows an error when the purchases fail to load', async () => {
    const component = await render(prices(), itemRead(), null);
    expect(component.expenses()).toBeNull();
  });

  it('titles the chart with the currency only when there are several', async () => {
    const one = await render(prices());
    expect(one.priceTitle(series())).toBe('Price History');
    const two = await render(
      prices({ series: [series(), series({ currency_code: 'USD', currency_exponent: 2 })] }),
    );
    expect(two.priceTitle(series())).toBe('Price History · NGN');
  });

  it('formats the unit, or says none is recorded', async () => {
    expect((await render(prices())).unitLabel()).toBe('each');
    expect((await render(prices())).subtitle()).toBe('Each · used in 1 project');
    expect((await render(prices({ unit: null }), itemRead({ unit: null }))).unitLabel()).toBe(
      'no unit recorded',
    );
  });

  it('formats increases and decreases', async () => {
    const component = await render(prices());
    expect(component.changeLabel(series())).toBe('up 15.0%');
    expect(component.changeLabel(series({ change_percent: -8 }))).toBe('down 8.0%');
    expect(component.changeLabel(series({ change_percent: 0 }))).toBe('no change');
    expect(component.changeLabel(series({ change_percent: null }))).toBe(component.notSet);
  });

  it('shows the date the change is measured from', async () => {
    const component = await render(prices());
    expect(component.changeSince(series())).toContain('2026');
    expect(component.changeSince(series())).toContain('₦200');
  });

  it('lists each currency separately', async () => {
    const component = await render(
      prices({ series: [series(), series({ currency_code: 'USD', currency_exponent: 2 })] }),
    );
    expect(component.series().map((s) => s.currency_code)).toEqual(['NGN', 'USD']);
  });

  it('handles a missing item', async () => {
    const component = await render(null);
    expect(component.prices()).toBeNull();
    expect(component.series()).toEqual([]);
  });

  it('sets the page title to the item name', async () => {
    await render(prices({ name: 'Six inch blocks' }));
    TestBed.tick();
    expect(TestBed.inject(Title).getTitle()).toBe('Six inch blocks · Setout');
  });

  it('switches to the edit form and back after saving', async () => {
    const component = await render(prices());
    component.startEdit();
    expect(component.editing()).toBe(true);
    await component.onSaved();
    expect(component.editing()).toBe(false);
  });

  it('archives the item and offers Undo in the toast', async () => {
    const component = await render(prices());
    await component.archive();
    expect(archived).toEqual(['i1']);
    expect(toastActions[0]?.label).toBe('Undo');
    toastActions[0]?.run();
    await Promise.resolve();
    expect(restored).toEqual(['i1']);
  });

  it('permanently deletes an archived item only after DELETE is typed', async () => {
    const component = await render(prices(), itemRead({ archived_at: '2026-02-01T00:00:00Z' }));
    component.requestDelete();
    await component.deletePermanently();
    expect(deleted).toEqual([]);
    component.deleteConfirmationText.set('delete');
    await component.deletePermanently();
    expect(deleted).toEqual(['i1']);
    expect(navigations[0][0]).toEqual(['/items']);
  });

  it('places one chart point per purchase', async () => {
    const component = await render(prices());
    const chart = component.chartOf(series());
    expect(chart.dots.length).toBe(3);
    expect(chart.line.split(' ').length).toBe(3);
    expect(chart.dots[0].y).toBeGreaterThan(chart.dots[2].y);
  });

  it('leaves the page title unchanged for a missing item', async () => {
    TestBed.inject(Title).setTitle('Item · Setout');
    await render(null);
    TestBed.tick();
    expect(TestBed.inject(Title).getTitle()).toBe('Item · Setout');
  });
});
