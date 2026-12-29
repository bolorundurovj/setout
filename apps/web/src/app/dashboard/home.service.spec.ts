import { TestBed } from '@angular/core/testing';
import { Api } from '@setout/api-client';
import { HomeService } from './home.service';

interface Invocation {
  name: string;
  currency: string | null;
  offset?: number;
  params?: Record<string, unknown>;
}

describe('HomeService', () => {
  let invocations: Invocation[];

  function configure(reply: (name: string, params?: Record<string, unknown>) => unknown) {
    invocations = [];
    TestBed.resetTestingModule();
    const api = {
      invoke: async (
        fn: { name: string },
        params?: { currency?: string | null; offset?: number },
      ) => {
        invocations.push({
          name: fn.name,
          currency: params?.currency ?? null,
          offset: params?.offset,
          params,
        });
        const result = reply(fn.name, params);
        if (result instanceof Error) {
          throw result;
        }
        return result;
      },
    };
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    return TestBed.inject(HomeService);
  }

  const summary = {
    project_count: 2,
    currencies: [
      { currency_code: 'NGN', currency_exponent: 2, project_count: 1 },
      { currency_code: 'USD', currency_exponent: 2, project_count: 1 },
    ],
    currency_code: 'NGN',
    currency_exponent: 2,
    currency_project_count: 1,
    budgeted_amount: 100,
    spent_amount: 40,
    alerts: [],
  };

  function stubReply(name: string): unknown {
    if (name === 'getHomeSummary') {
      return summary;
    }
    if (name === 'getHomeMonths') {
      return { currency_code: 'NGN', currency_exponent: 2, months: [], highest_month: null };
    }
    if (name === 'getHomeProjects') {
      return { rows: [], total: 0, limit: 100, offset: 0 };
    }
    if (name === 'listAllDeliveries') {
      return { items: [], total: 0, limit: 100, offset: 0, outstanding_amount: 0 };
    }
    return { rows: [] };
  }

  it('requests the summary and then each section', async () => {
    const service = configure(stubReply);

    await service.load();

    expect(invocations.map((call) => call.name)).toEqual([
      'getHomeSummary',
      'getHomeMonths',
      'getHomeProjects',
      'getHomeLatest',
      'listAllDeliveries',
    ]);
    expect(service.summary()?.project_count).toBe(2);
    expect(service.months()?.currency_code).toBe('NGN');
    expect(service.projects()?.rows).toEqual([]);
    expect(service.recent()?.rows).toEqual([]);
    expect(service.deliveries()?.items).toEqual([]);
    expect(service.error()).toBeNull();
  });

  it('requests outstanding deliveries by expected date', async () => {
    const service = configure(stubReply);

    await service.load();

    const call = invocations.find((item) => item.name === 'listAllDeliveries');
    expect(call?.params).toEqual({ outstanding_only: true, sort: 'expected', limit: 100 });
  });

  it('uses the server default currency, then requests it explicitly', async () => {
    const service = configure(stubReply);

    await service.load();

    expect(invocations[0].currency).toBeNull();
    const sections = invocations.slice(1).filter((call) => call.name !== 'listAllDeliveries');
    expect(sections.map((call) => call.currency)).toEqual(['NGN', 'NGN', 'NGN']);
    expect(service.currency()).toBe('NGN');
  });

  it('reloads every section in the selected currency', async () => {
    const service = configure(stubReply);
    await service.load();
    invocations = [];

    await service.selectCurrency('USD');

    const calls = invocations.filter((call) => call.name !== 'listAllDeliveries');
    expect(calls.map((call) => call.currency)).toEqual(['USD', 'USD', 'USD', 'USD']);
  });

  it('skips reloading when the selected currency is unchanged', async () => {
    const service = configure(stubReply);
    await service.load();
    invocations = [];

    await service.selectCurrency('NGN');

    expect(invocations).toEqual([]);
  });

  it('clears sections and sets an error when requests fail', async () => {
    const service = configure(() => new Error('offline'));

    await service.load();

    expect(service.summary()).toBeNull();
    expect(service.months()).toBeNull();
    expect(service.error()).toBe('Could not load Home.');
  });

  it('keeps loaded sections when one request fails', async () => {
    const service = configure((name) =>
      name === 'getHomeMonths' ? new Error('offline') : stubReply(name),
    );

    await service.load();

    expect(service.summary()?.project_count).toBe(2);
    expect(service.months()).toBeNull();
    expect(service.recent()?.rows).toEqual([]);
    expect(service.error()).toBe('Could not load Home.');
  });

  it('collects all pages of home projects when total exceeds one page', async () => {
    const service = configure((name, params) => {
      if (name !== 'getHomeProjects') {
        return stubReply(name);
      }
      const offset = Number(params?.['offset'] ?? 0);
      return offset === 0
        ? { rows: [{ id: 'p1' }, { id: 'p2' }], total: 3, limit: 100, offset: 0 }
        : { rows: [{ id: 'p3' }], total: 3, limit: 100, offset };
    });

    await service.load();

    expect(service.projects()?.rows.map((row) => row.id)).toEqual(['p1', 'p2', 'p3']);
    const projectCalls = invocations.filter((call) => call.name === 'getHomeProjects');
    expect(projectCalls.map((call) => call.offset)).toEqual([0, 2]);
  });

  it('loads notes, budgets and agreements for the projects on Home', async () => {
    const service = configure((name, params) => {
      if (name === 'getHomeProjects') {
        return {
          rows: [
            { id: 'p1', budgeted_amount: 100 },
            { id: 'p2', budgeted_amount: 0 },
          ],
          total: 2,
          limit: 100,
          offset: 0,
        };
      }
      if (name === 'listProjects') {
        return { items: [{ id: 'p1', notes: 'House' }], total: 1, limit: 100, offset: 0 };
      }
      if (name === 'getProjectBudget') {
        return { project_id: params?.['project_id'], categories: [] };
      }
      if (name === 'listAgreements') {
        return { items: [{ id: `a-${params?.['project_id']}` }], total: 1 };
      }
      return stubReply(name);
    });

    await service.load();

    const budgetCalls = invocations.filter((call) => call.name === 'getProjectBudget');
    expect(budgetCalls.map((call) => call.params?.['project_id'])).toEqual(['p1']);
    const listCall = invocations.find((call) => call.name === 'listProjects');
    expect(listCall?.params?.['include_archived']).toBeUndefined();
    expect(service.projectDetails()?.map((row) => row.notes)).toEqual(['House']);
    expect(service.budgets()?.map((row) => row.project_id)).toEqual(['p1']);
    expect(service.agreements()?.map((row) => row.id)).toEqual(['a-p1', 'a-p2']);
  });

  it('keeps Home free of errors when a project detail request fails', async () => {
    const service = configure((name) => {
      if (name === 'getHomeProjects') {
        return { rows: [{ id: 'p1', budgeted_amount: 100 }], total: 1, limit: 100, offset: 0 };
      }
      if (name === 'getProjectBudget' || name === 'listAgreements') {
        return new Error('Not found');
      }
      if (name === 'listProjects') {
        return { items: [], total: 0, limit: 100, offset: 0 };
      }
      return stubReply(name);
    });

    await service.load();

    expect(service.error()).toBeNull();
    expect(service.budgets()).toEqual([]);
    expect(service.agreements()).toEqual([]);
  });

  it('names the vendor and payer of the latest expenses shown', async () => {
    const rows = ['e1', 'e2', 'e3', 'e4', 'e5'].map((id) => ({ id }));
    const expenses: Record<string, object> = {
      e1: { id: 'e1', vendor_id: 'v1', paid_by_id: null, cost_type: 'labour', attachment_count: 0 },
      e2: { id: 'e2', vendor_id: null, paid_by_id: 'u1', cost_type: null, attachment_count: 2 },
      e3: { id: 'e3', vendor_id: 'v1', paid_by_id: null, cost_type: null, attachment_count: 0 },
    };
    const service = configure((name, params) => {
      if (name === 'getHomeLatest') {
        return { rows };
      }
      if (name === 'getExpense') {
        return expenses[String(params?.['expense_id'])] ?? new Error('Not found');
      }
      if (name === 'getVendor') {
        return { name: 'Kunle Bricklaying' };
      }
      if (name === 'getPerson') {
        return { name: 'Aunty Ngozi' };
      }
      return stubReply(name);
    });

    await service.load();

    const expenseCalls = invocations.filter((call) => call.name === 'getExpense');
    expect(expenseCalls.length).toBe(4);
    expect(invocations.filter((call) => call.name === 'getVendor').length).toBe(1);
    expect(service.expenseDetails()).toEqual([
      {
        id: 'e1',
        vendor: 'Kunle Bricklaying',
        payer: null,
        cost_type: 'labour',
        attachment_count: 0,
      },
      { id: 'e2', vendor: null, payer: 'Aunty Ngozi', cost_type: null, attachment_count: 2 },
      { id: 'e3', vendor: 'Kunle Bricklaying', payer: null, cost_type: null, attachment_count: 0 },
    ]);
    expect(service.error()).toBeNull();
  });

  it('loads the latest uncategorised expense of the alert project', async () => {
    const service = configure((name) => {
      if (name === 'getHomeSummary') {
        return {
          ...summary,
          alerts: [{ kind: 'uncategorised', project_id: 'p1', detail: '1 expense', amount: 5 }],
        };
      }
      if (name === 'listExpenses') {
        return { items: [{ id: 'e9', spent_on: '2026-11-19' }], total: 1 };
      }
      return stubReply(name);
    });

    await service.load();

    const call = invocations.find((item) => item.name === 'listExpenses');
    expect(call?.params).toEqual({
      project_id: 'p1',
      uncategorised_only: true,
      sort: 'recent',
      limit: 1,
    });
    expect(service.uncategorised()?.spent_on).toBe('2026-11-19');
  });

  it('is loading until the summary arrives, then ready', async () => {
    const service = configure(stubReply);
    expect(service.status()).toBe('idle');

    const loading = service.load();
    expect(service.status()).toBe('loading');
    await loading;
    expect(service.status()).toBe('ready');
  });

  it('moves to error when the summary fails to load', async () => {
    const service = configure((name) =>
      name === 'getHomeSummary' ? new Error('offline') : stubReply(name),
    );
    await service.load();
    expect(service.status()).toBe('error');
    expect(service.summary()).toBeNull();
  });
});
