import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import type { ProjectRead } from '@setout/api-client';
import { BudgetService } from '../budget/budget.service';
import { AgreementService } from '../agreements/agreement.service';
import { DeliveryService } from '../deliveries/delivery.service';
import { ExpenseService } from '../expenses/expense.service';
import { ItemService } from '../items/item.service';
import { PersonService } from '../people/person.service';
import { ToastService } from '../toast.service';
import { VendorService } from '../vendors/vendor.service';
import { ProjectCountsService, type ProjectCounts } from './project-counts.service';
import { ProjectDetailComponent } from './project-detail.component';
import { ProjectService } from './project.service';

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

// Other tabs read more of each service than these tests need; missing members return null.
function lenient<T extends object>(stub: T): T {
  return new Proxy(stub, {
    get: (target, key) =>
      key in target ? target[key as keyof T] : typeof key === 'string' ? () => null : undefined,
  });
}

describe('ProjectDetailComponent', () => {
  let fixture: ComponentFixture<ProjectDetailComponent>;
  let counts: ProjectCounts;
  let countLoads: string[];

  function render(tab?: string) {
    counts = { expenses: 16, commitments: 3 };
    countLoads = [];
    const projects = { get: async () => project, error: () => null, currencies: () => [] };
    const expenses = {
      expenses: () => [],
      summary: () => null,
      total: () => 0,
      page: () => 1,
      months: () => null,
      monthPage: () => undefined,
      categoryPage: () => undefined,
      status: () => 'ready',
      monthsStatus: () => 'ready',
      monthStatus: () => 'ready',
      categoryStatus: () => 'ready',
      saving: () => false,
      error: () => null,
      load: async () => undefined,
      goTo: async () => undefined,
      loadSummary: async () => undefined,
      loadMonths: async () => undefined,
      loadForMonth: async () => undefined,
      loadForCategory: async () => undefined,
      add: async () => null,
      archive: async () => undefined,
      markSaved: () => undefined,
      resetMonthGroups: () => undefined,
      totalAmount: () => 0,
    };
    const budget = {
      budget: () => null,
      categories: () => [],
      items: () => ({}),
      presetNames: () => [],
      budgetedTotal: () => 0,
      status: () => 'ready',
      itemStatus: () => 'ready',
      error: () => null,
      loading: () => false,
      load: async () => undefined,
      loadItems: async () => undefined,
      loadPresets: async () => undefined,
    };

    const emptyList = {
      items: () => [],
      vendors: () => [],
      people: () => [],
      choices: () => [],
      loadChoices: async () => undefined,
      choicesHasMore: () => false,
      choicesLoading: () => false,
      loadMoreChoices: async () => undefined,
      total: () => 0,
      page: () => 1,
      status: () => 'ready',
      loading: () => false,
      saving: () => false,
      error: () => null,
      load: async () => undefined,
      add: async () => null,
      lastPrice: async () => null,
      prices: async () => null,
      expenseSummary: async () => null,
    };

    const agreements = {
      agreements: () => [],
      agreementExpenses: () => ({}),
      agreementTotal: () => 0,
      advances: () => [],
      advanceTotal: () => 0,
      balancesTotal: () => 0,
      balances: () => [],
      status: () => 'ready',
      balancesStatus: () => 'ready',
      load: async () => undefined,
      loadBalances: async () => undefined,
      loadAgreementExpenses: async () => undefined,
      loadAll: async () => undefined,
      error: () => null,
      saving: () => false,
      hasMore: () => false,
      advancePage: () => 1,
      loadAdvances: async () => undefined,
    };
    const deliveries = {
      outstanding: () => ({ rows: [], total: 0, outstandingAmount: 0 }),
      outstandingStatus: () => 'ready',
      loadOutstanding: async () => undefined,
      received: () => ({ rows: [], total: 0, outstandingAmount: 0 }),
      receivedStatus: () => 'ready',
      loadReceived: async () => undefined,
      error: () => null,
      saving: () => false,
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ProjectService, useValue: lenient(projects) },
        { provide: ExpenseService, useValue: lenient(expenses) },
        { provide: BudgetService, useValue: lenient(budget) },
        { provide: ItemService, useValue: lenient(emptyList) },
        { provide: VendorService, useValue: lenient(emptyList) },
        { provide: PersonService, useValue: lenient(emptyList) },
        { provide: ToastService, useValue: { show: () => undefined } },
        { provide: AgreementService, useValue: lenient(agreements) },
        { provide: DeliveryService, useValue: lenient(deliveries) },
        {
          provide: ProjectCountsService,
          useValue: {
            load: async (id: string) => {
              countLoads.push(id);
              return counts;
            },
          },
        },
      ],
    });
    fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.componentRef.setInput('id', 'p1');
    if (tab !== undefined) {
      fixture.componentRef.setInput('tab', tab);
    }
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('reads the expense filters from the URL', () => {
    const component = render('expenses');
    fixture.componentRef.setInput('q', 'cement');
    fixture.componentRef.setInput('vendor', 'v1');
    fixture.componentRef.setInput('from', '2026-03-01');
    fixture.componentRef.setInput('sort', 'largest');
    fixture.componentRef.setInput('category', 'c1');
    fixture.componentRef.setInput('uncategorised', '1');
    fixture.detectChanges();

    expect(component.expenseFilters()).toEqual({
      search: 'cement',
      vendorId: 'v1',
      paidById: '',
      itemId: '',
      from: '2026-03-01',
      to: '',
      sort: 'largest',
      categoryId: 'c1',
      uncategorisedOnly: true,
    });
  });

  it('sorts by most recent when the URL has no sort', () => {
    const component = render('expenses');
    expect(component.expenseFilters().sort).toBe('recent');
  });

  it('opens the overview tab by default', () => {
    expect(render().activeTab()).toBe('overview');
  });

  it('opens the tab named in the URL', () => {
    expect(render('expenses').activeTab()).toBe('expenses');
  });

  it('opens the renamed tab for links that use an old tab key', () => {
    expect(render('expense').activeTab()).toBe('expenses');
    expect(render('table').activeTab()).toBe('overview');
    expect(render('psettings').activeTab()).toBe('settings');
    expect(render('dashboard').activeTab()).toBe('overview');
    expect(render('compare').activeTab()).toBe('overview');
    expect(render('months').activeTab()).toBe('expenses');
    expect(render('agreements').activeTab()).toBe('commitments');
    expect(render('changes').activeTab()).toBe('activity');
  });

  it('opens the commitments tab for the old deliveries key', () => {
    expect(render('deliveries').activeTab()).toBe('commitments');
  });

  it('falls back to the overview tab for an unknown tab name', () => {
    expect(render('nonsense').activeTab()).toBe('overview');
  });

  it('includes the expenses tab', () => {
    const component = render();
    expect(component.tabs.some((tab) => tab.key === 'expenses')).toBe(true);
  });

  it('names the open tab', () => {
    expect(render('expenses').activeTabName()).toBe('Expenses');
  });

  it('titles the Settings tab Project Settings', () => {
    const component = render('settings');
    expect(component.activeTabName()).toBe('Settings');
    expect(component.activeHeading()).toBe('Project Settings');
  });

  it('shows the expense and commitment counts beside their tabs, outside the tab names', async () => {
    const component = render();
    await component.load();
    await component.loadCounts();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const tab = (key: string) => element.querySelector<HTMLElement>(`#project-${key}-tab`);

    expect(countLoads).toContain('p1');
    expect(tab('expenses')?.querySelector('.count')?.textContent?.trim()).toBe('16');
    expect(tab('commitments')?.querySelector('.count')?.textContent?.trim()).toBe('3');
    expect(tab('expenses')?.querySelector('.count')?.getAttribute('aria-hidden')).toBe('true');
    expect(tab('budget')?.querySelector('.count')).toBeNull();
  });

  it('leaves out a count of zero or one that failed to load', async () => {
    const component = render();
    counts = { expenses: 0, commitments: null };
    await component.loadCounts();
    expect(component.tabCount('expenses')).toBeNull();
    expect(component.tabCount('commitments')).toBeNull();
  });

  async function body(tab?: string): Promise<HTMLElement> {
    const component = render(tab);
    await component.load();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders only the open tab', async () => {
    const budget = await body('budget');
    expect(budget.querySelectorAll('.page > *').length).toBe(1);
    expect(budget.querySelector('app-budget')).toBeTruthy();
    expect(budget.querySelector('app-project-dashboard')).toBeNull();
    expect(budget.querySelector('app-project-summary')).toBeNull();

    const overview = await body();
    expect(overview.querySelectorAll('.page > *').length).toBe(1);
    expect(overview.querySelector('app-project-dashboard')).toBeTruthy();
  });

  it('shows the budget summary above the tabs on the Overview tab only', async () => {
    const overview = await body();
    const summary = overview.querySelector('.project-head app-project-summary');
    expect(summary).toBeTruthy();
    expect(summary?.nextElementSibling?.getAttribute('role')).toBe('tablist');
  });

  it('links the open tab to its panel and keeps only it in the tab order', async () => {
    const element = await body('budget');
    const tabs = Array.from(element.querySelectorAll<HTMLElement>('[role="tab"]'));
    const selected = tabs.filter((tab) => tab.getAttribute('tabindex') === '0');
    const panel = element.querySelector('[role="tabpanel"]');

    expect(selected.map((tab) => tab.id)).toEqual(['project-budget-tab']);
    expect(selected[0].getAttribute('aria-controls')).toBe('project-budget-panel');
    expect(panel?.id).toBe('project-budget-panel');
    expect(panel?.getAttribute('aria-labelledby')).toBe('project-budget-tab');
  });

  it('moves between tabs with the arrow keys and focuses the new tab', async () => {
    const element = await body();
    TestBed.inject(Router).navigate = async () => true;
    const tabs = () => Array.from(element.querySelectorAll<HTMLElement>('[role="tab"]'));

    tabs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('expenses');
    expect(document.activeElement).toBe(tabs()[1]);

    tabs()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('settings');
  });

  it('writes the selected tab to the URL', () => {
    const component = render();
    const router = TestBed.inject(Router);
    const navigations: unknown[][] = [];
    router.navigate = async (commands: unknown[]) => {
      navigations.push(commands);
      return true;
    };

    component.selectTab('budget');

    expect(component.activeTab()).toBe('budget');
    expect(navigations[0]).toEqual(['/projects', 'p1', 'budget']);
  });

  it('navigates to the overview tab path explicitly', () => {
    const component = render('budget');
    const router = TestBed.inject(Router);
    const navigations: unknown[][] = [];
    router.navigate = async (commands: unknown[]) => {
      navigations.push(commands);
      return true;
    };

    component.selectTab('overview');

    expect(navigations[0]).toEqual(['/projects', 'p1', 'overview']);
  });

  it('shows the project and open tab in the page title', async () => {
    const component = render('budget');
    await component.load();
    fixture.detectChanges();

    expect(TestBed.inject(Title).getTitle()).toBe('Jacaranda Close, Ewuru · Budget · Setout');
  });

  it('updates the page title when the tab changes', async () => {
    const component = render();
    await component.load();
    fixture.detectChanges();
    const title = TestBed.inject(Title);
    expect(title.getTitle()).toBe('Jacaranda Close, Ewuru · Overview · Setout');

    // Stub navigate so only the title effect runs.
    TestBed.inject(Router).navigate = async () => true;
    component.selectTab('commitments');
    fixture.detectChanges();
    expect(title.getTitle()).toBe('Jacaranda Close, Ewuru · Commitments · Setout');
  });
});
