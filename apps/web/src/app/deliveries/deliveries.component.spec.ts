import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { DeliveryRead, ProjectRead } from '@setout/api-client';
import { provideRouter } from '@angular/router';
import { ToastService, type ToastOptions } from '../toast.service';
import type { RequestStatus } from '../ui/request-status';
import { DeliveriesComponent } from './deliveries.component';
import { DeliveryService } from './delivery.service';

const project: ProjectRead = {
  id: 'p1',
  name: 'Jacaranda Close, Ewuru',
  currency_code: 'NGN',
  currency_exponent: 2,
  land_id: null,
  land_name: null,
  status: 'active',
  notes: null,
  budgeted_amount: 0,
  spent_amount: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  archived_at: null,
};

function delivery(overrides: Partial<DeliveryRead> = {}): DeliveryRead {
  return {
    id: 'd1',
    project_id: 'p1',
    expense_id: 'e1',
    vendor_id: 'v1',
    vendor_name: 'Corner Depot Cement',
    description: '17 bags of cement',
    expected: '2026-10-25',
    amount: 7_650_000,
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

function deliveryList(rows: DeliveryRead[], overrides: Record<string, unknown> = {}) {
  return {
    rows,
    total: rows.length,
    outstandingAmount: rows
      .filter((row) => !row.received_at)
      .reduce((sum, row) => sum + row.amount, 0),
    ...overrides,
  };
}

describe('DeliveriesComponent', () => {
  let markedReceived: string[];
  let markedOutstanding: string[];
  let archived: string[];
  let restored: string[];
  let deleted: string[];
  let changed: Record<string, unknown>[];
  let pagesAsked: number[];
  let added: Record<string, unknown>[];
  let toasts: { message: string; options?: ToastOptions }[];
  let fixture: ComponentFixture<DeliveriesComponent>;
  const outstandingStatus = signal<RequestStatus>('ready');

  afterEach(() => outstandingStatus.set('ready'));

  function render(
    outstanding: ReturnType<typeof deliveryList> = deliveryList([]),
    received: ReturnType<typeof deliveryList> = deliveryList([]),
  ) {
    markedReceived = [];
    markedOutstanding = [];
    archived = [];
    restored = [];
    deleted = [];
    changed = [];
    pagesAsked = [];
    added = [];
    toasts = [];
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [DeliveriesComponent],
      providers: [
        {
          provide: DeliveryService,
          useValue: {
            error: () => null,
            expenseNames: () => ({ e1: '12 bags of cement plus delivery' }),
            loadExpenseNames: async () => undefined,
            outstanding: () => outstanding,
            outstandingStatus: () => outstandingStatus(),
            received: () => received,
            loadOutstanding: async (_id: string, page = 1) => {
              pagesAsked.push(page);
            },
            loadReceived: async () => undefined,
            markReceived: async (id: string) => {
              markedReceived.push(id);
            },
            markOutstanding: async (id: string) => {
              markedOutstanding.push(id);
            },
            archive: async (id: string) => {
              archived.push(id);
            },
            restore: async (id: string) => {
              restored.push(id);
              return delivery({ id });
            },
            delete: async (id: string) => {
              deleted.push(id);
            },
            saving: () => false,
            expenseChoices: () => [],
            expenseChoicesTotal: () => 0,
            expenseChoicesLoading: () => false,
            loadExpenseChoices: async () => undefined,
            add: async (_projectId: string, body: Record<string, unknown>) => {
              added.push(body);
              return delivery({ id: 'd9' });
            },
            update: async (id: string, body: Record<string, unknown>) => {
              changed.push({ id, ...body });
              return delivery({ id, description: String(body['description']) });
            },
          },
        },
        provideRouter([]),
        {
          provide: ToastService,
          useValue: {
            show: (message: string, _type?: string, options?: ToastOptions) =>
              toasts.push({ message, options }),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(DeliveriesComponent);
    fixture.componentRef.setInput('project', project);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('summarises the outstanding count and total from the server', () => {
    const component = render(
      deliveryList([delivery({ id: 'a' })], { total: 14, outstandingAmount: 20_000_000 }),
    );
    expect(component.outstandingSummary()).toContain('14 items outstanding');
    expect(component.outstandingSummary()).toContain('200,000');
  });

  it('says all items are received when none are outstanding', () => {
    const component = render(
      deliveryList([]),
      deliveryList([delivery({ received_at: '2026-08-16T00:00:00Z' })]),
    );
    expect(component.outstandingSummary()).toBe('All paid items have been received.');
  });

  it('shows Loading instead of the empty state until the first load finishes', () => {
    outstandingStatus.set('loading');
    const component = render();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(component.outstandingSummary()).toBe('');
    expect(text).toContain('Loading deliveries…');
    expect(text).not.toContain('No outstanding items.');
  });

  it('does not report everything received when the load failed', () => {
    outstandingStatus.set('error');
    const component = render();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(component.outstandingSummary()).toBe('');
    expect(text).not.toContain('All paid items have been received.');
    expect(text).not.toContain('No outstanding items.');
  });

  it('loads the requested page', async () => {
    const component = render(deliveryList([delivery({ id: 'a' })], { total: 30 }));
    await component.goToOutstanding(3);
    expect(component.outstandingPage()).toBe(3);
    expect(pagesAsked).toContain(3);
  });

  it('updates a delivery and sends a blank expected date as null', async () => {
    const component = render(deliveryList([delivery({ id: 'd1' })]));
    component.startEdit(delivery({ id: 'd1', description: '17 bags of cement' }));
    expect(component.editDescription()).toBe('17 bags of cement');

    component.editDescription.set('18 bags of cement');
    component.editExpected.set('  ');
    await component.saveEdit(delivery({ id: 'd1' }));

    expect(changed).toEqual([{ id: 'd1', description: '18 bags of cement', expected: null }]);
    expect(component.editing()).toBeNull();
  });

  it('disables saving when the description is blank', () => {
    const component = render(deliveryList([delivery({ id: 'd1' })]));
    component.startEdit(delivery({ id: 'd1' }));
    component.editDescription.set('   ');
    expect(component.canSaveEdit()).toBe(false);
  });

  it('archives a delivery', async () => {
    const component = render(deliveryList([delivery({ id: 'd1' })]));
    await component.archive(delivery({ id: 'd1' }));
    expect(archived).toEqual(['d1']);
  });

  it('offers Undo in the archive toast, which restores the delivery', async () => {
    const component = render(deliveryList([delivery({ id: 'd1' })]));
    await component.archive(delivery({ id: 'd1', description: '17 bags' }));
    expect(toasts[0].options?.action?.label).toBe('Undo');

    toasts[0].options?.action?.run();

    expect(restored).toEqual(['d1']);
  });

  it('tags an overdue delivery in danger colours and a future one in info colours', () => {
    const component = render();
    expect(component.dueTag(delivery({ is_overdue: true }))?.tone).toBe('danger');
    expect(component.dueTag(delivery({ is_overdue: false }))?.tone).toBe('info');
    expect(component.dueTag(delivery({ expected: null }))).toBeNull();
  });

  it('records a new delivery against a chosen expense', async () => {
    const component = render();
    component.openForm();
    expect(component.drawerTitle()).toBe('New Delivery');
    component.newExpenseId.set('e9');
    component.newExpected.set('2027-01-02');
    await component.saveNew();
    expect(added).toEqual([{ expense_id: 'e9', description: null, expected: '2027-01-02' }]);
    expect(component.adding()).toBe(false);
  });

  it('shows the expected date after the paid date', () => {
    const component = render();
    expect(component.outstandingDetail(delivery())).toContain(
      `expected ${component.formatExpected('2026-10-25')}`,
    );
    expect(component.outstandingDetail(delivery({ expected: null }))).not.toContain('expected');
  });

  it('permanently deletes an archived delivery when confirmed', async () => {
    const component = render(
      deliveryList([]),
      deliveryList([delivery({ id: 'd1', archived_at: '2026-08-16T00:00:00Z' })]),
    );
    component.pendingDelete.set('d1');
    component.deleteConfirmationText.set('DELETE');
    await component.deletePermanently(delivery({ id: 'd1', archived_at: '2026-08-16T00:00:00Z' }));
    expect(deleted).toEqual(['d1']);
    expect(component.pendingDelete()).toBeNull();
  });

  it('names the expense that paid for the delivery once it has loaded', () => {
    const component = render(deliveryList([delivery({ id: 'a', expense_id: 'e1' })]));
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('paid with');
    expect(text).toContain('12 bags of cement plus delivery');
    expect(component.paidWith(delivery({ expense_id: 'unknown' }))).toBeNull();
  });

  it('shows a placeholder when the vendor is not recorded', () => {
    const component = render();
    expect(component.vendorName(delivery({ vendor_name: null }))).toBe('vendor not recorded');
  });

  it('marks a delivery received and then outstanding', async () => {
    const component = render(deliveryList([delivery({ id: 'd1' })]));
    await component.markReceived(delivery({ id: 'd1' }));
    expect(markedReceived).toEqual(['d1']);

    await component.markOutstanding(delivery({ id: 'd1' }));
    expect(markedOutstanding).toEqual(['d1']);
  });
});
