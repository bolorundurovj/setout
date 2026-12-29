import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Router, provideRouter } from '@angular/router';
import type { ItemPriceSummary, ItemRead } from '@setout/api-client';
import { ToastService } from '../toast.service';
import { SEARCH_DEBOUNCE_MS } from '../ui/debounce';
import { ItemService } from './item.service';
import { ItemsComponent } from './items.component';

function price(overrides: Partial<ItemPriceSummary> = {}): ItemPriceSummary {
  return {
    currency_code: 'NGN',
    currency_exponent: 2,
    count: 5,
    first_price: 200_00,
    first_paid_on: '2026-01-05',
    last_price: 270_00,
    last_paid_on: '2026-05-05',
    lowest_price: 200_00,
    highest_price: 270_00,
    change_percent: 35.0,
    ...overrides,
  };
}

function item(overrides: Partial<ItemRead> = {}): ItemRead {
  return {
    id: 'i1',
    name: 'Six inch blocks',
    unit: 'each',
    notes: null,
    purchase_count: 5,
    prices: [price()],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

describe('ItemsComponent', () => {
  let rows: ItemRead[];
  let added: unknown[];
  let searches: (string | undefined)[];
  let pages: number[];
  let navigations: unknown[][];
  let toasts: { message: string; type: string }[];
  let addResult: ItemRead | null;

  function render(initial: ItemRead[] = [item()]) {
    rows = initial;
    added = [];
    searches = [];
    pages = [];
    navigations = [];
    toasts = [];
    addResult = item({ id: 'i2', name: 'Cement' });

    const items = {
      items: () => rows,
      total: () => rows.length,
      page: () => 1,
      choices: () => rows,
      status: () => 'ready',
      loading: () => false,
      saving: () => false,
      error: () => null,
      load: async (search?: string) => void searches.push(search),
      goTo: async (page: number) => void pages.push(page),
      loadChoices: async () => undefined,
      add: async (body: unknown) => {
        added.push(body);
        return addResult;
      },
      edit: async () => null,
      archive: async () => undefined,
      restore: async () => undefined,
      delete: async () => undefined,
      prices: async () => null,
      lastPrice: async () => null,
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ItemsComponent],
      providers: [
        provideRouter([]),
        { provide: ItemService, useValue: items },
        {
          provide: ToastService,
          useValue: {
            show: (message: string, type = 'success') => void toasts.push({ message, type }),
          },
        },
      ],
    });
    TestBed.inject(Router).navigate = (...args: unknown[]) => {
      navigations.push(args);
      return Promise.resolve(true);
    };
    const fixture = TestBed.createComponent(ItemsComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('loads items on init', () => {
    render();
    expect(searches.length).toBe(1);
  });

  it('opens and closes the New Item form', () => {
    const component = render();
    component.openForm();
    expect(component.showForm()).toBe(true);
    component.closeForm();
    expect(component.showForm()).toBe(false);
  });

  it('debounces search before loading', () => {
    vi.useFakeTimers();
    try {
      const component = render();
      component.onSearch({ target: { value: 'inc' } } as unknown as Event);
      component.onSearch({ target: { value: 'inch' } } as unknown as Event);

      expect(component.search()).toBe('inch');
      expect(searches.length).toBe(1);

      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);

      expect(searches).toEqual([undefined, 'inch']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens an item', () => {
    render().openItem('i1');
    expect(navigations[0][0]).toEqual(['/items', 'i1']);
  });

  it('shows the latest purchase date across currencies', () => {
    const component = render();
    const dated = item({
      prices: [
        price({ last_paid_on: '2026-03-01' }),
        price({ currency_code: 'USD', last_paid_on: '2026-05-05' }),
      ],
    });
    expect(component.lastBought(dated)).toContain('5 May');
    expect(component.lastBought(item({ prices: [] }))).toBe(component.notSet);
  });

  it('formats the unit, or a placeholder when none is set', () => {
    const component = render();
    expect(component.unitLabel(item())).toBe('Each');
    expect(component.unitLabel(item({ unit: 'bag' }))).toBe('Per bag');
    expect(component.unitLabel(item({ unit: null }))).toBe('No unit recorded');
  });

  it('marks archived items in the subtitle', () => {
    const component = render();
    expect(component.subtitle(item({ unit: 'bag', archived_at: '2026-01-02T00:00:00Z' }))).toBe(
      'Per bag · Archived',
    );
  });

  it('formats a price in its own currency', () => {
    const component = render();
    expect(component.money(200_00, price())).toContain('200');
  });
});
