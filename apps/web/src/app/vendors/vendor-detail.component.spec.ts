import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import type { DeliveryRead, VendorExpenseSummary, VendorRead } from '@setout/api-client';
import { ChangeService } from '../changes/change.service';
import { DeliveryService } from '../deliveries/delivery.service';
import { ToastService } from '../toast.service';
import type { RequestStatus } from '../ui/request-status';
import { VendorDetailComponent } from './vendor-detail.component';
import type { RecordExpense } from './record-expenses';
import { VendorService } from './vendor.service';

function expense(overrides: Partial<RecordExpense> = {}): RecordExpense {
  return {
    id: 'e1',
    project_id: 'p1',
    project_name: 'First project',
    currency_code: 'NGN',
    currency_exponent: 2,
    description: '12 bags of cement plus delivery',
    amount: 114_000_00,
    quantity: null,
    unit_rate: null,
    spent_on: '2026-11-12',
    item_id: null,
    vendor_id: 'v1',
    paid_by_id: null,
    category_id: null,
    agreement_id: null,
    cost_type: null,
    notes: null,
    attachment_count: 0,
    created_at: '2026-11-12T00:00:00Z',
    updated_at: '2026-11-12T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

function vendor(overrides: Partial<VendorRead> = {}): VendorRead {
  return {
    id: 'v1',
    name: 'A Vendor',
    trade: 'a trade',
    contact_name: 'A Contact',
    phone: '0000 000 0000',
    email: null,
    notes: null,
    expense_count: 2,
    totals: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

const summary: VendorExpenseSummary = {
  vendor_id: 'v1',
  name: 'A Vendor',
  projects: [
    {
      project_id: 'p1',
      project_name: 'First project',
      currency_code: 'NGN',
      currency_exponent: 2,
      expense_count: 2,
      spent_amount: 800_000_00,
    },
  ],
};

function outstandingDelivery(overrides: Partial<DeliveryRead> = {}): DeliveryRead {
  return {
    id: 'd1',
    project_id: 'p1',
    expense_id: 'e1',
    vendor_id: 'v1',
    vendor_name: 'A Vendor',
    description: '17 bags of cement',
    expected: '2026-10-25',
    amount: 76_500_00,
    currency_code: 'NGN',
    currency_exponent: 2,
    spent_on: '2026-08-14',
    received_at: null,
    attachment_count: 0,
    created_at: '2026-08-14T00:00:00Z',
    updated_at: '2026-08-14T00:00:00Z',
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

describe('VendorDetailComponent', () => {
  let toastActions: { label: string; run: () => void }[];
  let edits: unknown[];
  let archived: string[];
  let restored: string[];
  let deleted: string[];
  let toasts: { message: string; type: string }[];
  let navigations: unknown[][];
  let outstandingDeliveries: DeliveryRead[];
  let marked: string[];
  let reloads: { vendorId: string; page: number }[];
  let deliveryStatus: RequestStatus;
  let fixture: ComponentFixture<VendorDetailComponent>;

  async function render(
    current: VendorRead | null = vendor(),
    outstanding: DeliveryRead[] = [],
    loads: {
      agreements?: unknown[] | null;
      deliveries?: RequestStatus;
      expenses?: RecordExpense[] | null;
    } = {},
  ) {
    toastActions = [];
    edits = [];
    archived = [];
    restored = [];
    deleted = [];
    toasts = [];
    navigations = [];
    outstandingDeliveries = outstanding;
    marked = [];
    reloads = [];
    deliveryStatus = loads.deliveries ?? 'ready';

    const vendors = {
      error: () => null,
      get: async () => current,
      expenseSummary: async () => (current ? summary : null),
      agreements: async () => (loads.agreements === undefined ? [] : loads.agreements),
      activity: async () => ({
        expenses: loads.expenses === undefined ? [expense()] : loads.expenses,
        projectNames: new Map([['p1', 'First project']]),
      }),
      edit: async (_id: string, body: unknown) => void edits.push(body),
      archive: async (id: string) => void archived.push(id),
      restore: async (id: string) => void restored.push(id),
      delete: async (id: string) => void deleted.push(id),
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [VendorDetailComponent],
      providers: [
        provideRouter([]),
        { provide: VendorService, useValue: vendors },
        {
          provide: DeliveryService,
          useValue: {
            error: () => null,
            vendorStatus: () => deliveryStatus,
            forVendor: () => ({
              rows: outstandingDeliveries,
              total: outstandingDeliveries.length,
              outstandingAmount: 0,
            }),
            loadForVendor: async (vendorId: string, page = 1) =>
              void reloads.push({ vendorId, page }),
            markReceived: async (id: string) => void marked.push(id),
          },
        },
        {
          provide: ToastService,
          useValue: {
            show: (
              message: string,
              type = 'success',
              options: { action?: { label: string; run: () => void } } = {},
            ) => {
              toasts.push({ message, type });
              if (options.action) {
                toastActions.push(options.action);
              }
            },
          },
        },
        { provide: ChangeService, useValue: changeServiceStub },
      ],
    });
    const router = TestBed.inject(Router);
    router.navigate = (...args: unknown[]) => {
      navigations.push(args);
      return Promise.resolve(true);
    };

    fixture = TestBed.createComponent(VendorDetailComponent);
    fixture.componentRef.setInput('id', 'v1');
    fixture.detectChanges();
    const component = fixture.componentInstance;
    await component.load();
    return component;
  }

  it('loads the vendor and its expense summary', async () => {
    const component = await render();
    expect(component.vendor()?.name).toBe('A Vendor');
    expect(component.expenseSummary()?.projects.length).toBe(1);
    expect(component.loading()).toBe(false);
  });

  it('lists the outstanding deliveries for the vendor', async () => {
    const component = await render(vendor(), [outstandingDelivery()]);
    expect(component.outstandingDeliveries().map((row) => row.description)).toEqual([
      '17 bags of cement',
    ]);
    expect(component.deliveryLine(outstandingDelivery())).toContain('Delivery due 25 Oct');
    expect(component.deliveryLine(outstandingDelivery())).toContain('· First project');
    expect(component.deliveryLine(outstandingDelivery({ expected: null }))).toContain(
      'no delivery date',
    );
  });

  it('reloads the outstanding deliveries after marking one received', async () => {
    const component = await render(vendor(), [outstandingDelivery()]);
    await component.markReceived(outstandingDelivery());
    expect(marked).toEqual(['d1']);
    expect(reloads).toContainEqual({ vendorId: 'v1', page: 1 });
  });

  it('pages through outstanding deliveries for the vendor', async () => {
    const component = await render(vendor(), [outstandingDelivery()]);
    await component.goToDeliveryPage(2);

    expect(component.deliveryPage()).toBe(2);
    expect(reloads).toContainEqual({ vendorId: 'v1', page: 2 });
  });

  it('opens the edit form', async () => {
    (await render()).edit();
    expect(navigations[0][0]).toEqual(['/vendors', 'v1', 'edit']);
  });

  it('lists each expense with its date, project and amount', async () => {
    await render();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('12 bags of cement plus delivery · 12 Nov');
    expect(text).toContain('First project');
    expect(text).toContain('114,000');
  });

  it('says when expenses on archived projects are not listed', async () => {
    const component = await render(vendor(), [], { expenses: [] });
    expect(component.hasUnlistedExpenses()).toBe(true);
  });

  it('shows an error when the expenses fail to load', async () => {
    await render(vendor(), [], { expenses: null });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Could not load the expenses.',
    );
  });

  it('archives and restores', async () => {
    const component = await render();
    await component.archive();
    await component.restore();

    expect(archived).toEqual(['v1']);
    expect(restored).toEqual(['v1']);
  });

  it('offers Undo after archiving', async () => {
    const component = await render();
    await component.archive();
    expect(toastActions[0]?.label).toBe('Undo');
    toastActions[0]?.run();
    await Promise.resolve();
    expect(restored).toEqual(['v1']);
  });

  it('shows the spend per project and the deliveries due as stats', async () => {
    await render(vendor(), [outstandingDelivery()]);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Spent, First project');
    expect(text).toContain('Deliveries Due');
    expect(text).toContain('Mark Received');
  });

  it('permanently deletes an archived vendor and redirects', async () => {
    const component = await render(vendor({ archived_at: '2026-08-16T00:00:00Z' }));
    component.deleteConfirmationText.set('DELETE');
    await component.deletePermanently();

    expect(deleted).toEqual(['v1']);
    expect(navigations[0][0]).toEqual(['/vendors']);
  });

  it('flags a vendor with only a name as incomplete', async () => {
    const component = await render();
    expect(component.isIncomplete(vendor())).toBe(false);
    expect(component.isIncomplete(vendor({ trade: null, contact_name: null, phone: null }))).toBe(
      true,
    );
  });

  it('formats a project row in the project currency', async () => {
    const component = await render();
    expect(component.formatSpent(summary.projects[0])).toContain('800,000');
  });

  it('shows no vendor when the vendor is not found', async () => {
    const component = await render(null);
    expect(component.vendor()).toBeNull();
    expect(component.expenseSummary()).toBeNull();
  });

  it('shows the vendor name in the page title', async () => {
    await render(vendor({ name: 'Corner Depot Cement' }));
    TestBed.tick();
    expect(TestBed.inject(Title).getTitle()).toBe('Corner Depot Cement · Setout');
  });

  it('keeps the page title when the vendor is not found', async () => {
    TestBed.inject(Title).setTitle('Vendor · Setout');
    await render(null);
    TestBed.tick();
    expect(TestBed.inject(Title).getTitle()).toBe('Vendor · Setout');
  });

  it('shows an error when the agreements fail to load', async () => {
    const component = await render(vendor(), [], { agreements: null });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(component.agreementsStatus()).toBe('error');
    expect(text).toContain('Could not load the agreements.');
  });

  it('shows None for agreements and hides the card once they load empty', async () => {
    const component = await render();
    fixture.detectChanges();
    expect(component.agreementsLabel()).toBe('None');
    const headings = [...(fixture.nativeElement as HTMLElement).querySelectorAll('h2')];
    expect(headings.map((h) => h.textContent?.trim())).not.toContain('Agreements');
  });

  it('shows an error when the outstanding deliveries fail to load', async () => {
    await render(vendor(), [], { deliveries: 'error' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Could not load the outstanding deliveries.',
    );
  });
});
