import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type {
  AgreementRead,
  CategoryRead,
  DeliveryPage,
  DeliveryRead,
  HomeAlert,
  HomeExpenseSummary,
  HomeLatest,
  HomeMonths,
  HomeProject,
  HomeProjects,
  HomeSummary,
  ExpenseRead,
  ProjectBudget,
  ProjectRead,
} from '@setout/api-client';
import { AuthService } from '../auth/auth.service';
import { NewExpenseService } from '../expenses/new-expense.service';
import type { RequestStatus } from '../ui/request-status';
import { DashboardComponent } from './dashboard.component';
import { HomeExpenseDetail, HomeService } from './home.service';

function summary(over: Partial<HomeSummary> = {}): HomeSummary {
  return {
    project_count: 2,
    currencies: [{ currency_code: 'NGN', currency_exponent: 2, project_count: 2 }],
    currency_code: 'NGN',
    currency_exponent: 2,
    currency_project_count: 2,
    budgeted_amount: 592_830_000,
    spent_amount: 536_930_000,
    alerts: [],
    ...over,
  };
}

function months(over: Partial<HomeMonths> = {}): HomeMonths {
  return {
    currency_code: 'NGN',
    currency_exponent: 2,
    months: [],
    highest_month: null,
    ...over,
  };
}

function project(over: Partial<HomeProject> = {}): HomeProject {
  return {
    id: 'p1',
    name: 'Jacaranda Close, Ewuru',
    currency_code: 'NGN',
    currency_exponent: 2,
    budgeted_amount: 100_000_00,
    spent_amount: 40_000_00,
    expense_count: 9,
    ...over,
  };
}

function projects(rows: HomeProject[]): HomeProjects {
  return { rows, total: rows.length, limit: 100, offset: 0 };
}

function alert(over: Partial<HomeAlert> = {}): HomeAlert {
  return {
    kind: 'uncategorised',
    title: 'Uncategorised Expenses',
    detail: '1 expense across 1 project',
    amount: 61_000_00,
    urgent: true,
    project_id: 'p1',
    ...over,
  };
}

function delivery(over: Partial<DeliveryRead> = {}): DeliveryRead {
  return {
    id: 'd1',
    amount: 100_00,
    archived_at: null,
    attachment_count: 0,
    created_at: '2026-12-01T10:00:00Z',
    currency_code: 'NGN',
    currency_exponent: 2,
    description: '17 bags of cement',
    expected: '2027-01-02',
    expense_id: 'e1',
    is_overdue: false,
    project_id: 'p1',
    received_at: null,
    spent_on: '2026-12-01',
    updated_at: '2026-12-01T10:00:00Z',
    vendor_id: 'v1',
    vendor_name: 'Corner Depot Cement',
    ...over,
  };
}

function deliveryPage(items: DeliveryRead[]): DeliveryPage {
  return {
    items,
    limit: 100,
    offset: 0,
    total: items.length,
    outstanding_amount: 0,
    outstanding_by_currency: [],
  };
}

function expense(over: Partial<HomeExpenseSummary> = {}): HomeExpenseSummary {
  return {
    id: 'e42',
    project_id: 'p2',
    project_name: 'Palm Ridge Bungalow',
    currency_code: 'NGN',
    currency_exponent: 2,
    category_name: 'Foundation',
    description: 'Cement',
    amount: 100,
    spent_on: '2026-08-14',
    ...over,
  };
}

function category(over: Partial<CategoryRead> = {}): CategoryRead {
  return {
    id: 'c1',
    project_id: 'p1',
    parent_id: null,
    name: 'Structure and exterior',
    code: null,
    is_group: false,
    sort_order: 0,
    budgeted_amount: 1_100_000_00,
    spent_amount: 1_468_800_00,
    own_budgeted_amount: 1_100_000_00,
    own_spent_amount: 1_468_800_00,
    expense_count: 4,
    own_expense_count: 4,
    archived_at: null,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
    ...over,
  };
}

function budget(categories: CategoryRead[], projectId = 'p1'): ProjectBudget {
  return {
    project_id: projectId,
    budgeted_amount: categories.reduce((sum, item) => sum + item.budgeted_amount, 0),
    currency_code: 'NGN',
    currency_exponent: 2,
    categories,
  };
}

function agreement(over: Partial<AgreementRead> = {}): AgreementRead {
  return {
    id: 'a1',
    project_id: 'p1',
    vendor_id: 'v2',
    vendor_name: 'Kunle Bricklaying',
    description: 'Block work',
    agreed_amount: 180_000_00,
    paid_amount: 145_000_00,
    balance_amount: 35_000_00,
    attachment_count: 0,
    notes: null,
    archived_at: null,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
    ...over,
  };
}

function detail(over: Partial<ProjectRead> = {}): ProjectRead {
  return {
    id: 'p1',
    name: 'Jacaranda Close, Ewuru',
    currency_code: 'NGN',
    currency_exponent: 2,
    budgeted_amount: 0,
    spent_amount: 0,
    status: 'active',
    land_id: 'l1',
    land_name: 'Jacaranda Close Plot',
    notes: 'Three-bedroom house.',
    archived_at: null,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
    ...over,
  };
}

function expenseDetail(over: Partial<HomeExpenseDetail> = {}): HomeExpenseDetail {
  return {
    id: 'e42',
    vendor: null,
    payer: null,
    cost_type: null,
    attachment_count: 0,
    ...over,
  };
}

function monthKey(offset: number): string {
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `${day.getFullYear()}-${`${day.getMonth() + 1}`.padStart(2, '0')}`;
}

describe('DashboardComponent', () => {
  let navigations: unknown[][];
  let selectedCurrencies: string[];
  let opened: (string | null | undefined)[];
  let fixture: ComponentFixture<DashboardComponent>;

  function render(
    fixtures: {
      summary?: HomeSummary | null;
      months?: HomeMonths;
      projects?: HomeProjects | null;
      recent?: HomeLatest;
      deliveries?: DeliveryPage | null;
      projectDetails?: ProjectRead[] | null;
      budgets?: ProjectBudget[] | null;
      agreements?: AgreementRead[] | null;
      expenseDetails?: HomeExpenseDetail[] | null;
      uncategorised?: ExpenseRead | null;
      status?: RequestStatus;
      error?: string | null;
    } = {},
  ) {
    navigations = [];
    selectedCurrencies = [];
    opened = [];
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: HomeService,
          useValue: {
            summary: () => (fixtures.summary === undefined ? summary() : fixtures.summary),
            months: () => fixtures.months ?? months(),
            projects: () => (fixtures.projects === undefined ? projects([]) : fixtures.projects),
            recent: () => fixtures.recent ?? { rows: [] },
            deliveries: () => fixtures.deliveries ?? null,
            projectDetails: () => fixtures.projectDetails ?? null,
            budgets: () => fixtures.budgets ?? null,
            agreements: () => fixtures.agreements ?? null,
            expenseDetails: () => fixtures.expenseDetails ?? null,
            uncategorised: () => fixtures.uncategorised ?? null,
            currency: () => 'NGN',
            status: () => fixtures.status ?? 'ready',
            loading: () => false,
            error: () => fixtures.error ?? null,
            load: async () => undefined,
            selectCurrency: async (code: string) => void selectedCurrencies.push(code),
          },
        },
        {
          provide: NewExpenseService,
          useValue: { open: (projectId?: string | null) => void opened.push(projectId) },
        },
        { provide: AuthService, useValue: { user: () => ({ name: 'Ngozi Okafor' }) } },
      ],
    });
    const router = TestBed.inject(Router);
    router.navigate = async (...args: unknown[]) => {
      navigations.push(args);
      return true;
    };
    fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('shows Loading while the summary loads', () => {
    render({ summary: null, status: 'loading' });
    expect(text()).toContain('Loading…');
    expect(text()).not.toContain('No projects yet.');
  });

  it('shows the error and no Loading line when the summary fails', () => {
    render({ summary: null, status: 'error', error: 'Could not load Home.' });
    expect(text()).toContain('Could not load Home.');
    expect(text()).not.toContain('Loading…');
  });

  it('shows the date, title, header actions and the account initials', () => {
    const component = render();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('h1')?.textContent).toContain('Home');
    expect(text()).toContain(component.today);
    expect(text()).toContain('New Project');
    expect(text()).toContain('New Expense');
    expect(host.querySelector('a.avatar')?.textContent?.trim()).toBe('NO');
  });

  it('opens the New Expense sheet from the header', () => {
    render().newExpense();
    expect(opened).toEqual([null]);
  });

  it('computes the amount left and the share of budget used', () => {
    const component = render();

    expect(component.remaining()).toBe(55_900_000);
    expect(component.isOverBudget()).toBe(false);
    expect(component.remainingLabel()).toBe('Left to Spend');
    expect(component.usedLabel()).toBe('90.6% of budget used');
  });

  it('shows the Over Budget card in danger styling when spending exceeds the budget', () => {
    const component = render({ summary: summary({ budgeted_amount: 100, spent_amount: 150 }) });

    expect(component.isOverBudget()).toBe(true);
    expect(component.remainingLabel()).toBe('Over Budget');
    expect(component.remaining()).toBe(50);
    expect((fixture.nativeElement as HTMLElement).querySelector('.stat.over')).not.toBeNull();
  });

  it('counts expenses across the projects in the selected currency', () => {
    const component = render({
      projects: projects([project(), project({ id: 'p2', expense_count: 7 })]),
    });

    expect(component.spentNote()).toBe('16 expenses · NGN');
    expect(component.budgetedNote()).toBe('2 projects');
  });

  it('notes a single currency when only one is in use', () => {
    const component = render();

    expect(component.hasMultipleCurrencies()).toBe(false);
    expect(component.currencyNote()).toBe('2 projects, all in NGN.');
  });

  it('shows a pill per currency and notes currencies are not combined', () => {
    const component = render({
      summary: summary({
        project_count: 3,
        currency_project_count: 2,
        currencies: [
          { currency_code: 'NGN', currency_exponent: 2, project_count: 2 },
          { currency_code: 'USD', currency_exponent: 2, project_count: 1 },
        ],
      }),
    });

    expect(component.currencies().map((choice) => component.pillLabel(choice))).toEqual([
      'NGN 2',
      'USD 1',
    ]);
    expect(component.isSelectedCurrency(component.currencies()[0])).toBe(true);
    expect(component.currencyNote()).toContain('never combined');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.chip[aria-pressed="true"]')
        ?.textContent,
    ).toContain('NGN 2');
  });

  it('selects the currency of the pressed pill', () => {
    render().showCurrency({ currency_code: 'USD', currency_exponent: 2, project_count: 1 });
    expect(selectedCurrencies).toEqual(['USD']);
  });

  it('charts the last three months and highlights the latest one', () => {
    const component = render({
      months: months({
        months: [
          { month: monthKey(-3), amount: 10_000_00 },
          { month: monthKey(-2), amount: 46_900_000 },
          { month: monthKey(-1), amount: 62_480_000 },
          { month: monthKey(0), amount: 123_250_000 },
        ],
      }),
    });

    const bars = component.bars();
    expect(bars.map((bar) => bar.month)).toEqual([monthKey(-2), monthKey(-1), monthKey(0)]);
    expect(bars.map((bar) => bar.current)).toEqual([false, false, true]);
    expect(bars.map((bar) => bar.figure)).toEqual(['₦469k', '₦625k', '₦1.23m']);
    expect(bars[2].height).toBe(100);
    expect(bars[0].height).toBe(38);
    expect(component.monthsCaption()).toBe('Last three months');
    expect(component.chartLabel()).toContain('in NGN');
  });

  it('gives a zero month a minimum bar height', () => {
    const component = render({
      months: months({
        months: [
          { month: '2026-07', amount: 100_000 },
          { month: '2026-08', amount: 0 },
        ],
      }),
    });

    expect(component.bars()[1].height).toBe(2);
    expect(component.monthsCaption()).toBe('Latest months with spending');
  });

  it('formats each project in its own currency', () => {
    const component = render();
    const row = project({ currency_code: 'USD', spent_amount: 1_500_00 });

    expect(component.rowMoney(row, row.spent_amount)).toContain('1,500');
  });

  it('describes each project against its budget', () => {
    const component = render();

    expect(component.rowBudgetStatus(project())).toBe('₦60,000 left · 40% used');
    expect(component.rowBudgetStatus(project({ spent_amount: 108_000_00 }))).toBe(
      '₦8,000 over · 108% used',
    );
    expect(component.rowBudgetStatus(project({ budgeted_amount: 0 }))).toBe('No budget set');
    expect(component.rowLine(project({ budgeted_amount: 0, expense_count: 0 }))).toBe(
      'No budget or expenses yet',
    );
    expect(component.rowIsNearBudget(project({ spent_amount: 92_000_00 }))).toBe(true);
  });

  it('fills a project meter to the spent share and adds an over-budget segment', () => {
    const component = render();
    const overBudget = project({ budgeted_amount: 100, spent_amount: 150 });

    expect(component.rowFill(project())).toBe(40);
    expect(component.rowOverBudgetPercent(project())).toBe(0);
    expect(component.rowFill(overBudget)).toBeCloseTo(66.6667, 3);
    expect(component.rowOverBudgetPercent(overBudget)).toBeCloseTo(33.3333, 3);
  });

  it('features the first project with money in it on a phone', () => {
    const empty = project({ id: 'p0', budgeted_amount: 0, spent_amount: 0, expense_count: 0 });
    const building = project({ id: 'p2' });

    expect(render({ projects: projects([empty, building]) }).lead()?.id).toBe('p2');
    expect(render({ projects: projects([empty]) }).lead()?.id).toBe('p0');
  });

  it('links a project without a budget to its Budget tab', () => {
    render({ projects: projects([project({ budgeted_amount: 0, expense_count: 0 })]) });
    const link = (fixture.nativeElement as HTMLElement).querySelector('.projects a.set-budget');

    expect(link?.textContent).toContain('Set a Budget');
    expect(link?.getAttribute('href')).toBe('/projects/p1/budget');
  });

  it('lists over-budget projects first and opens the project overview', () => {
    const component = render({
      projects: projects([project({ budgeted_amount: 100_000_00, spent_amount: 134_000_00 })]),
    });

    const [item] = component.attention();
    expect(item.tone).toBe('danger');
    expect(item.title).toBe('Jacaranda Close, Ewuru is 34% over budget');
    expect(item.detail).toBe('₦134,000 spent of ₦100,000');
    expect(item.link).toEqual(['/projects', 'p1', 'overview']);
  });

  it('opens uncategorised expenses filtered on the project Expenses tab', () => {
    const component = render({
      summary: summary({ alerts: [alert({ detail: '3 expenses across 2 projects' })] }),
    });

    const [item] = component.attention();
    expect(item.tone).toBe('warn');
    expect(item.title).toBe('3 expenses have no category');
    expect(item.detail).toBe('₦61,000 across 2 projects');
    expect(item.link).toEqual(['/projects', 'p1', 'expenses']);
    expect(item.query).toEqual({ uncategorised: '1' });
  });

  it('lists each outstanding delivery and opens the project Commitments tab', () => {
    const component = render({
      summary: summary({
        alerts: [alert({ kind: 'deliveries', detail: '2 paid expenses outstanding' })],
      }),
      projects: projects([project()]),
      deliveries: deliveryPage([
        delivery(),
        delivery({ id: 'd2', expected: '2026-12-01', is_overdue: true, vendor_name: null }),
        delivery({ id: 'd3', project_id: 'archived' }),
      ]),
    });

    const items = component.attention();
    expect(items.map((item) => item.title)).toEqual([
      '17 bags of cement due 2 January',
      '17 bags of cement overdue since 1 December',
    ]);
    expect(items.map((item) => item.tone)).toEqual(['info', 'warn']);
    expect(items[0].detail).toBe('Corner Depot Cement · paid');
    expect(items[1].detail).toBe('Paid');
    expect(items[0].link).toEqual(['/projects', 'p1', 'commitments']);
    expect(component.deliveriesCount()).toBe('2');
    expect(component.deliveriesNote()).toBe('Next on 2 January');
  });

  it('falls back to the deliveries alert until deliveries load', () => {
    const component = render({
      summary: summary({
        alerts: [alert({ kind: 'deliveries', detail: '2 paid expenses outstanding' })],
      }),
    });

    const [item] = component.attention();
    expect(item.detail).toBe('2 paid expenses outstanding');
    expect(item.link).toEqual(['/projects', 'p1', 'commitments']);
    expect(component.deliveriesCount()).toBe('2');
  });

  it('says when nothing needs attention', () => {
    render();
    expect(text()).toContain('Nothing needs attention.');
  });

  it('links each latest expense to the expense on its project', () => {
    render({ recent: { rows: [expense(), expense({ id: 'e43', category_name: null })] } });
    const host = fixture.nativeElement as HTMLElement;
    const links = Array.from(host.querySelectorAll('.latest tbody a'));

    expect(links[0].getAttribute('href')).toBe('/projects/p2/expenses?expense=e42');
    expect(host.querySelector('.latest tbody tr.flag')?.textContent).toContain('Uncategorised');
  });

  it('shows All Expenses only when one project is in view', () => {
    expect(render({ projects: projects([project()]) }).allExpensesLink()).toEqual([
      '/projects',
      'p1',
      'expenses',
    ]);
    expect(
      render({ projects: projects([project(), project({ id: 'p2' })]) }).allExpensesLink(),
    ).toBeNull();
  });

  it('lists projects with money first and keeps the rest in order', () => {
    const empty = project({ id: 'p0', budgeted_amount: 0, spent_amount: 0, expense_count: 0 });
    const component = render({ projects: projects([empty, project(), project({ id: 'p2' })]) });

    expect(component.rows().map((row) => row.id)).toEqual(['p1', 'p2', 'p0']);
  });

  it('describes a project by its notes and land record', () => {
    const component = render({
      projectDetails: [detail(), detail({ id: 'p2', notes: null, land_name: null })],
    });

    expect(component.rowLine(project())).toBe('Three-bedroom house · Jacaranda Close Plot');
    expect(component.rowLine(project({ id: 'p2' }))).toBe('9 expenses');
    expect(component.rowLine(project({ id: 'p2', budgeted_amount: 0 }))).toBe(
      'No budget set · 9 expenses',
    );
  });

  it('lists categories over budget and opens the project Budget tab', () => {
    const component = render({
      projects: projects([project({ budgeted_amount: 100, spent_amount: 150 })]),
      budgets: [
        budget([
          category(),
          category({ id: 'c2', name: 'Interior work', spent_amount: 1_000_000_00 }),
          category({ id: 'c3', name: 'Blocks', parent_id: 'c1', spent_amount: 9_999_999_00 }),
        ]),
      ],
    });

    const items = component.attention();
    expect(items.map((item) => item.title)).toEqual(['Structure and exterior is 34% over']);
    expect(items[0].tone).toBe('danger');
    expect(items[0].detail).toBe('₦1,468,800 spent of ₦1,100,000');
    expect(items[0].link).toEqual(['/projects', 'p1', 'budget']);
  });

  it('counts budgeted categories once budgets load', () => {
    const component = render({
      projects: projects([project()]),
      budgets: [budget([category(), category({ id: 'c2', budgeted_amount: 0 })])],
    });

    expect(component.budgetedNote()).toBe('1 category');
  });

  it('names the project when two projects have the same alert', () => {
    const component = render({
      projects: projects([project(), project({ id: 'p2', name: 'Palm Ridge Bungalow' })]),
      budgets: [budget([category()]), budget([category({ id: 'c9', project_id: 'p2' })], 'p2')],
    });

    expect(component.attention().map((item) => item.detail)).toEqual([
      '₦1,468,800 spent of ₦1,100,000 · Jacaranda Close, Ewuru',
      '₦1,468,800 spent of ₦1,100,000 · Palm Ridge Bungalow',
    ]);
  });

  it('dates a single uncategorised expense', () => {
    const component = render({
      projects: projects([project()]),
      summary: summary({ alerts: [alert()] }),
      uncategorised: { spent_on: '2026-11-19' } as ExpenseRead,
    });

    const [item] = component.attention();
    expect(item.title).toBe('1 expense has no category');
    expect(item.detail).toBe('₦61,000 on 19 November');
    expect(item.short?.detail).toBe('₦61,000 · 19 Nov');
  });

  it('gives deliveries shorter wording on a phone', () => {
    const component = render({
      summary: summary({ alerts: [alert({ kind: 'deliveries', detail: '1 paid expense' })] }),
      projects: projects([project()]),
      deliveries: deliveryPage([delivery()]),
    });

    expect(component.attention()[0].short).toEqual({
      title: '17 bags of cement due 2 Jan',
      detail: 'Corner Depot Cement',
    });
  });

  it('lists agreements with money left to pay, opening Commitments', () => {
    const component = render({
      projects: projects([project()]),
      agreements: [
        agreement(),
        agreement({ id: 'a2', balance_amount: 0 }),
        agreement({ id: 'a3', project_id: 'elsewhere' }),
      ],
    });

    const items = component.attention();
    expect(items.map((item) => item.title)).toEqual(['Kunle Bricklaying: ₦35,000 left to pay']);
    expect(items[0].detail).toBe('₦145,000 of ₦180,000 paid');
    expect(items[0].tone).toBe('neutral');
    expect(items[0].link).toEqual(['/projects', 'p1', 'commitments']);
  });

  it('shows who was paid and the cost type or receipts under each latest expense', () => {
    const rows = [
      expense(),
      expense({ id: 'e43' }),
      expense({ id: 'e44', category_name: 'Interior work' }),
      expense({ id: 'e45' }),
    ];
    const component = render({
      recent: { rows },
      expenseDetails: [
        expenseDetail({ vendor: 'Kunle Bricklaying', cost_type: 'labour' }),
        expenseDetail({ id: 'e43', payer: 'Aunty Ngozi', cost_type: 'fixed' }),
        expenseDetail({ id: 'e44', cost_type: 'material' }),
        expenseDetail({
          id: 'e45',
          vendor: 'Bright Star',
          cost_type: 'material',
          attachment_count: 1,
        }),
      ],
    });

    expect(rows.map((row) => component.expenseLine(row))).toEqual([
      'Kunle Bricklaying · Labour',
      'Paid by Aunty Ngozi · Fixed',
      'Material',
      'Bright Star · 1 receipt',
    ]);
    expect(rows.map((row) => component.expensePhoneLine(row))).toEqual([
      'Kunle Bricklaying · 14 Aug',
      'Aunty Ngozi · 14 Aug',
      'Interior work · 14 Aug',
      'Bright Star · 14 Aug',
    ]);
  });

  it('names the project on latest expenses from several projects', () => {
    const rows = [expense(), expense({ id: 'e43', project_id: 'p1', project_name: 'Jacaranda' })];
    const component = render({
      recent: { rows },
      expenseDetails: [expenseDetail({ vendor: 'Kunle Bricklaying' })],
    });

    expect(component.expenseLine(rows[0])).toBe('Palm Ridge Bungalow · Kunle Bricklaying');
    expect(component.expenseLine(rows[1])).toBe('Jacaranda');
  });

  it('shows at most four latest expenses', () => {
    const rows = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => expense({ id }));
    expect(render({ recent: { rows } }).recent().length).toBe(4);
  });

  it('links All Expenses to the project the latest expenses come from', () => {
    const component = render({
      projects: projects([project(), project({ id: 'p2' })]),
      recent: { rows: [expense(), expense({ id: 'e43' })] },
    });

    expect(component.allExpensesLink()).toEqual(['/projects', 'p2', 'expenses']);
  });

  it('prompts to create a project when there are none', () => {
    const component = render({
      summary: summary({
        project_count: 0,
        currencies: [],
        currency_code: null,
        budgeted_amount: 0,
      }),
    });

    expect(text()).toContain('No projects yet.');
    expect(component.currencyNote()).toBe('');
    component.newProject();
    expect(navigations[0]).toEqual([['/projects'], { queryParams: { add: 1 } }]);
  });
});
