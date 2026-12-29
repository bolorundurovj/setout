import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Router, provideRouter } from '@angular/router';
import type { VendorRead } from '@setout/api-client';
import { SEARCH_DEBOUNCE_MS } from '../ui/debounce';
import { VendorService } from './vendor.service';
import { VendorsComponent } from './vendors.component';

function vendor(overrides: Partial<VendorRead> = {}): VendorRead {
  return {
    id: 'v1',
    name: 'A Vendor',
    trade: 'a trade',
    contact_name: 'A Contact',
    phone: '0000 000 0000',
    email: null,
    notes: null,
    expense_count: 1,
    totals: [
      { currency_code: 'NGN', currency_exponent: 2, expense_count: 1, spent_amount: 750_000_00 },
    ],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

describe('VendorsComponent', () => {
  let rows: VendorRead[];
  let loads: { search?: string; archived?: boolean }[];
  let navigations: unknown[][];

  let fixture: ComponentFixture<VendorsComponent>;

  function render(initial: VendorRead[] = [vendor()]) {
    rows = initial;
    loads = [];
    navigations = [];

    const vendors = {
      vendors: () => rows,
      total: () => rows.length,
      page: () => 1,
      choices: () => rows,
      status: () => 'ready',
      loading: () => false,
      saving: () => false,
      error: () => null,
      commitmentCounts: async () => new Map([['v1', { agreements: 1, deliveries: 2 }]]),
      load: async (search?: string, includeArchived?: boolean) =>
        void loads.push({ search, archived: includeArchived }),
      goTo: async () => undefined,
      loadChoices: async () => undefined,
      add: async () => null,
      edit: async () => null,
      archive: async () => undefined,
      restore: async () => undefined,
      get: async () => null,
      spend: async () => null,
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [VendorsComponent],
      providers: [provideRouter([]), { provide: VendorService, useValue: vendors }],
    });
    TestBed.inject(Router).navigate = (...args: unknown[]) => {
      navigations.push(args);
      return Promise.resolve(true);
    };
    fixture = TestBed.createComponent(VendorsComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('requests archived vendors only when the toggle is on', async () => {
    const component = render();
    await component.setIncludeArchived(true);

    expect(component.includeArchived()).toBe(true);
    expect(loads[1]).toEqual({ search: '', archived: true });
  });

  it('keeps the search term and loads once when the toggle changes', async () => {
    vi.useFakeTimers();
    try {
      const component = render();
      component.onSearch({ target: { value: 'Ondo' } } as unknown as Event);
      await component.setIncludeArchived(true);

      expect(loads[1]).toEqual({ search: 'Ondo', archived: true });

      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);

      expect(loads.length).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens a vendor', () => {
    render().open('v1');
    expect(navigations[0][0]).toEqual(['/vendors', 'v1']);
  });

  it('shows the contact name or a placeholder when there is none', () => {
    const component = render();
    expect(component.contactLabel(vendor())).toBe('A Contact');
    expect(component.contactLabel(vendor({ contact_name: null }))).toBe(component.notSet);
  });

  it('shows a placeholder when there is no phone', () => {
    const component = render();
    expect(component.phoneLabel(vendor())).toBe('0000 000 0000');
    expect(component.phoneLabel(vendor({ phone: null }))).toBe('—');
  });

  it('keeps the Show Archived label and reflects the state on the switch', async () => {
    const component = render();
    const fixtureSwitch = () =>
      (fixture.nativeElement as HTMLElement).querySelector('[role="switch"]') as HTMLElement;
    fixture.detectChanges();
    expect(fixtureSwitch().textContent?.trim()).toBe('Show Archived');
    expect(fixtureSwitch().getAttribute('aria-checked')).toBe('false');
    await component.setIncludeArchived(true);
    fixture.detectChanges();
    expect(fixtureSwitch().textContent?.trim()).toBe('Show Archived');
    expect(fixtureSwitch().getAttribute('aria-checked')).toBe('true');
  });

  it('opens the new vendor form', () => {
    render().newVendor();
    expect(navigations[0][0]).toEqual(['/vendors/new']);
  });

  it('formats a total in its own currency', () => {
    const component = render();
    expect(component.formatSpent(vendor().totals[0])).toContain('750,000');
  });

  it('adds agreement and delivery counts to the trade in the subtitle', async () => {
    const component = render();
    await Promise.resolve();
    expect(component.subtitle(vendor())).toBe('a trade · 1 agreement · 2 deliveries due');
    expect(component.subtitle(vendor({ id: 'v2', trade: null }))).toBe('');
    expect(component.subtitle(vendor({ id: 'v2', archived_at: '2026-01-02T00:00:00Z' }))).toBe(
      'a trade · Archived',
    );
  });
});
