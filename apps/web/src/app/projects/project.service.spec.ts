import { TestBed } from '@angular/core/testing';
import { Api, ProjectRead } from '@setout/api-client';
import { ProjectService } from './project.service';

function project(overrides: Partial<ProjectRead> = {}): ProjectRead {
  return {
    id: 'p1',
    name: 'Jacaranda Close, Ewuru',
    currency_code: 'NGN',
    currency_exponent: 2,
    status: 'active',
    land_id: null,
    land_name: null,
    notes: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    budgeted_amount: 0,
    spent_amount: 0,
    archived_at: null,
    ...overrides,
  };
}

function page(items: ProjectRead[]) {
  return { items, total: items.length, limit: 20, offset: 0 };
}

const emptySummary = {
  total: 0,
  active: 0,
  on_hold: 0,
  completed: 0,
  closed: 0,
  archived: 0,
  currency_codes: [],
};

describe('ProjectService', () => {
  let calls: unknown[][];
  let result: unknown;

  function configure(invoke?: (...args: unknown[]) => Promise<unknown>) {
    calls = [];
    const api = {
      invoke: async (...args: unknown[]) => {
        calls.push(args);
        if (invoke) {
          return invoke(...args);
        }
        const name = (args[0] as { name?: string })?.name;
        return name === 'getProjectSummary' ? emptySummary : result;
      },
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    return TestBed.inject(ProjectService);
  }

  it('loads projects', async () => {
    result = page([project()]);
    const service = configure();
    await service.load();
    expect(service.projects().length).toBe(1);
    expect(service.hasProjects()).toBe(true);
    expect(service.loading()).toBe(false);
  });

  it('sets an error when the list fails to load', async () => {
    const service = configure(() => Promise.reject(new Error('offline')));
    await service.load();
    expect(service.error()).toBe('Could not load the projects.');
    expect(service.loading()).toBe(false);
  });

  it('adds a created project to the top of the list', async () => {
    result = page([project({ id: 'p1' })]);
    const service = configure();
    await service.load();

    result = project({ id: 'p2', name: 'Owode Bungalow' });
    const created = await service.create({ name: 'Owode Bungalow', currency_code: 'NGN' });

    expect(created?.id).toBe('p2');
    expect(service.projects().map((p) => p.id)).toEqual(['p2', 'p1']);
  });

  it('removes an archived project from the list', async () => {
    result = page([project({ id: 'p1' }), project({ id: 'p2' })]);
    const service = configure();
    await service.load();

    result = undefined;
    await service.archive('p1');
    expect(service.projects().map((p) => p.id)).toEqual(['p2']);
  });

  it('replaces the restored project in the list', async () => {
    result = page([project({ id: 'p1', archived_at: '2026-02-01T00:00:00Z' })]);
    const service = configure();
    await service.load(true);

    result = project({ id: 'p1', archived_at: null });
    await service.restore('p1');
    expect(service.projects()[0].archived_at).toBeNull();
  });

  it('loads and pages projects in one status', async () => {
    result = { items: [project({ id: 'p1', status: 'on_hold' })], total: 2, limit: 1, offset: 0 };
    const service = configure();
    await service.load(false, 'on_hold');
    expect((calls[0][1] as { status: string }).status).toBe('on_hold');

    result = { items: [project({ id: 'p2', status: 'on_hold' })], total: 2, limit: 1, offset: 1 };
    await service.loadMore();
    const last = calls.find((call) => (call[1] as { offset?: number })?.offset === 1);
    expect((last?.[1] as { status: string }).status).toBe('on_hold');
  });

  it('drops a project from a status filter it no longer matches', async () => {
    result = page([project({ id: 'p1' }), project({ id: 'p2' })]);
    const service = configure();
    await service.load(false, 'active');

    result = project({ id: 'p1', status: 'closed' });
    await service.update('p1', { status: 'closed' });
    expect(service.projects().map((p) => p.id)).toEqual(['p2']);
    expect(service.total()).toBe(1);
  });

  it('only fetches currencies once', async () => {
    result = [{ code: 'NGN', name: 'Nigerian Naira', exponent: 2 }];
    const service = configure();
    await service.loadCurrencies();
    await service.loadCurrencies();
    expect(calls.length).toBe(1);
    expect(service.currencies()[0].code).toBe('NGN');
  });

  it('appends the next page instead of replacing', async () => {
    result = { items: [project({ id: 'p1' })], total: 2, limit: 1, offset: 0 };
    const service = configure();
    await service.load();
    expect(service.hasMore()).toBe(true);

    result = { items: [project({ id: 'p2' })], total: 2, limit: 1, offset: 1 };
    await service.loadMore();
    expect(service.projects().map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(service.hasMore()).toBe(false);
  });

  it('does not request more when every project is loaded', async () => {
    result = page([project()]);
    const service = configure();
    await service.load();
    const before = calls.length;
    await service.loadMore();
    expect(calls.length).toBe(before);
  });

  it('searches and pages picker choices separately from the project list', async () => {
    const service = configure(async (_fn, params) => {
      const offset = Number((params as { offset?: number }).offset ?? 0);
      return offset === 0
        ? { items: [project({ id: 'p1', name: 'Owode 1' })], total: 2, limit: 100, offset: 0 }
        : { items: [project({ id: 'p2', name: 'Owode 2' })], total: 2, limit: 100, offset };
    });

    await service.loadChoices('Owode');
    expect(service.choices().map((p) => p.id)).toEqual(['p1']);
    expect(service.choicesTotal()).toBe(2);
    expect(service.choicesHasMore()).toBe(true);
    expect((calls[0][1] as { search?: string }).search).toBe('Owode');

    await service.loadMoreChoices();
    expect(service.choices().map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(service.choicesHasMore()).toBe(false);
    expect(calls[1][1] as { search?: string; offset?: number }).toMatchObject({
      search: 'Owode',
      offset: 1,
    });
  });
});
