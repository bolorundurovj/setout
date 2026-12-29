import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { DeliveryRead, PersonBalance, ProjectRead } from '@setout/api-client';
import { AgreementService } from '../agreements/agreement.service';
import { BudgetService } from '../budget/budget.service';
import { DeliveryService } from '../deliveries/delivery.service';
import { ExpenseService } from '../expenses/expense.service';
import { ToastService } from '../toast.service';
import { ProjectDashboardComponent } from './project-dashboard.component';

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

function delivery(over: Partial<DeliveryRead> = {}): DeliveryRead {
  return {
    id: 'd1',
    project_id: 'p1',
    expense_id: 'x1',
    description: '17 bags of cement',
    vendor_id: 'v1',
    vendor_name: 'Corner Depot Cement',
    amount: 7_650_000,
    currency_code: 'NGN',
    currency_exponent: 2,
    expected: null,
    received_at: null,
    spent_on: '2026-11-12',
    attachment_count: 0,
    created_at: '2026-11-12T00:00:00Z',
    updated_at: '2026-11-12T00:00:00Z',
    archived_at: null,
    ...over,
  };
}

function balance(over: Partial<PersonBalance> = {}): PersonBalance {
  return {
    person_id: 'pe1',
    person_name: 'Aunty Ngozi',
    project_id: 'p1',
    currency_code: 'NGN',
    currency_exponent: 2,
    advanced_amount: 8_000_000,
    spent_amount: 4_750_000,
    balance_amount: 3_250_000,
    ...over,
  };
}

interface Setup {
  agreements?: unknown[];
  payments?: Record<string, unknown[]>;
  balances?: PersonBalance[];
  outstanding?: DeliveryRead[];
  outstandingTotal?: number;
  months?: Record<string, unknown> | null;
}

describe('ProjectDashboardComponent', () => {
  let fixture: ComponentFixture<ProjectDashboardComponent>;
  let calls: string[];
  let toasts: { message: string; options?: { action?: { label: string; run: () => void } } }[];
  const outstandingRows = signal<DeliveryRead[]>([]);

  function render(setup: Setup = {}) {
    calls = [];
    toasts = [];
    outstandingRows.set(setup.outstanding ?? []);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ProjectDashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AgreementService,
          useValue: {
            agreements: () => setup.agreements ?? [],
            agreementExpenses: () => setup.payments ?? {},
            balances: () => setup.balances ?? [],
            status: () => 'ready',
            balancesStatus: () => 'ready',
            load: async () => undefined,
            loadBalances: async () => undefined,
            loadAgreementExpenses: async () => calls.push('agreement expenses'),
          },
        },
        {
          provide: DeliveryService,
          useValue: {
            outstanding: () => ({
              rows: outstandingRows(),
              total: setup.outstandingTotal ?? outstandingRows().length,
              outstandingAmount: 0,
            }),
            outstandingStatus: () => 'ready',
            loadOutstanding: async (...args: unknown[]) => {
              calls.push(args[3] ? 'reload outstanding' : 'load outstanding');
            },
            markReceived: async (id: string) => {
              calls.push(`received ${id}`);
              outstandingRows.set([]);
            },
            markOutstanding: async (id: string) => calls.push(`outstanding ${id}`),
          },
        },
        {
          provide: BudgetService,
          useValue: { categories: () => [], status: () => 'ready', load: async () => undefined },
        },
        {
          provide: ExpenseService,
          useValue: {
            summary: () => null,
            total: () => 0,
            status: () => 'ready',
            months: () => setup.months ?? null,
            monthsStatus: () => 'ready',
            categoryPage: () => undefined,
            categoryStatus: () => 'ready',
            load: async () => undefined,
            loadMonths: async () => undefined,
            loadForCategory: async () => undefined,
          },
        },
        {
          provide: ToastService,
          useValue: {
            show: (message: string, _type?: string, options?: never) =>
              toasts.push({ message, options }),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(ProjectDashboardComponent);
    fixture.componentRef.setInput('project', project);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('shows the Budget by Category table and links View All to the Commitments tab', () => {
    render();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-budget-compare')).toBeTruthy();
    const viewAll = Array.from(element.querySelectorAll('a')).find(
      (link) => link.textContent?.trim() === 'View All',
    );
    expect(viewAll?.getAttribute('href')).toBe('/projects/p1/commitments');
  });

  it('shows agreements with a balance left, with what was paid and in how many payments', () => {
    const c = render({
      agreements: [
        {
          id: 'a1',
          vendor_name: 'Kunle Bricklaying',
          description: 'Block work',
          agreed_amount: 18_000_000,
          paid_amount: 14_500_000,
          balance_amount: 3_500_000,
          archived_at: null,
        },
        {
          id: 'a2',
          vendor_name: 'Emeka Roofing',
          description: 'Roof',
          agreed_amount: 100,
          paid_amount: 100,
          balance_amount: 0,
          archived_at: null,
        },
      ],
      payments: { a1: [{}, {}, {}, {}, {}] },
    });
    const [agreement] = c.visibleAgreements();
    expect(c.visibleAgreements().length).toBe(1);
    expect(c.paidPercent(agreement)).toBeCloseTo(80.56, 1);
    expect(c.paidNote(agreement)).toBe('₦145,000 of ₦180,000 paid in 5 payments');
    expect(text()).toContain('₦35,000 left');
  });

  it('shows what an advance holds, and what a person is owed', () => {
    const c = render({
      balances: [
        balance(),
        balance({ person_id: 'pe2', person_name: 'Musa Danjuma', balance_amount: 0 }),
        balance({
          person_id: 'pe3',
          person_name: 'Tunde Adeyemi',
          advanced_amount: 1_000_000,
          spent_amount: 1_500_000,
          balance_amount: -500_000,
        }),
      ],
    });
    const [held, owed] = c.visibleBalances();
    expect(c.visibleBalances().length).toBe(2);
    expect(c.balanceFigure(held)).toBe('₦32,500 held');
    expect(c.balanceNote(held)).toBe('₦47,500 of ₦80,000 spent on site');
    expect(c.spentPercent(held)).toBeCloseTo(59.375, 3);
    expect(c.balanceFigure(owed)).toBe('₦5,000 owed');
    expect(c.spentPercent(owed)).toBe(100);
  });

  it('describes an outstanding delivery by vendor and due date', () => {
    const c = render();
    expect(c.deliveryNote(delivery())).toBe('Corner Depot Cement');
    const year = new Date().getFullYear();
    expect(c.deliveryNote(delivery({ expected: `${year}-01-02` }))).toBe(
      'Corner Depot Cement · due 2 Jan',
    );
    expect(c.deliveryNote(delivery({ expected: '2031-12-01', is_overdue: true }))).toBe(
      'Corner Depot Cement · was due 1 Dec 2031',
    );
    expect(c.deliveryNote(delivery({ vendor_name: null }))).toBe('Vendor not recorded');
  });

  it('marks a delivery received, reloads the list and offers Undo', async () => {
    const c = render({ outstanding: [delivery()] });
    expect(text()).toContain('Mark Received');

    await c.markReceived(delivery());
    expect(calls).toContain('received d1');
    expect(calls).toContain('reload outstanding');
    expect(toasts[0].message).toBe('17 bags of cement marked received.');
    expect(toasts[0].options?.action?.label).toBe('Undo');

    toasts[0].options?.action?.run();
    await new Promise((resolve) => setTimeout(resolve));
    expect(calls).toContain('outstanding d1');
  });

  it('counts commitments beyond the rows shown', () => {
    const c = render({
      outstanding: [1, 2, 3, 4].map((n) => delivery({ id: `d${n}` })),
      outstandingTotal: 6,
    });
    expect(c.visibleDeliveries().length).toBe(3);
    expect(c.hiddenCommitments()).toBe(3);
  });

  it('says when there are no open commitments', () => {
    render();
    expect(text()).toContain('No open agreements, advances or deliveries.');
  });

  const part = (id: string | null, name: string, amount: number) => ({
    category_id: id,
    name,
    amount,
  });

  const months = (projectId = 'p1') => ({
    project_id: projectId,
    currency_code: 'NGN',
    currency_exponent: 2,
    highest_month: '2026-11',
    total_amount: 0,
    months: [
      {
        month: '2026-10',
        amount: 1000,
        expense_count: 2,
        categories: [part('a', 'Structure', 600), part('b', 'Interior', 400)],
      },
      {
        month: '2026-11',
        amount: 2000,
        expense_count: 6,
        categories: [
          part('a', 'Structure', 900),
          part('c', 'Foundation', 300),
          part('d', 'Equipment', 300),
          part('e', 'Finishing', 200),
          part(null, 'Uncategorised', 300),
        ],
      },
    ],
  });

  it('gives the four largest categories their own colour and groups the rest as Other', () => {
    const c = render({ months: months() });
    expect(c.series().map((entry) => entry.name)).toEqual([
      'Structure',
      'Interior',
      'Foundation',
      'Equipment',
      'Other',
      'Uncategorised',
    ]);
    expect(c.series()[0].slot).toBe('series-1');
  });

  it('scales each month to the highest month and splits it by category', () => {
    const c = render({ months: months() });
    const [october, november] = c.chart();
    expect(october.barWidth).toBe(50);
    expect(november.barWidth).toBe(100);
    expect(october.parts.map((p) => [p.name, p.width])).toEqual([
      ['Structure', 60],
      ['Interior', 40],
    ]);
    expect(november.parts.find((p) => p.key === 'other')?.amount).toBe(200);
    expect(october.description).toBe('Oct 2026, ₦10: Structure ₦6, Interior ₦4');
  });

  it('ignores monthly totals for another project', () => {
    const c = render({ months: months('other') });
    expect(c.chart()).toEqual([]);
    expect(text()).toContain('No expenses yet.');
  });
});
