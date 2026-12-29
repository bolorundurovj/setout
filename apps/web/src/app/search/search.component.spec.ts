import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { HitGroup, SearchResults } from '@setout/api-client';
import { ProjectNamesService } from './project-names.service';
import { SearchComponent } from './search.component';
import { SearchService } from './search.service';

function group(kind: HitGroup['kind'], hits: HitGroup['hits'], total?: number): HitGroup {
  return { kind, hits, total: total ?? hits.length };
}

describe('SearchComponent', () => {
  let queries: string[];
  let navigations: unknown[][];
  let response: SearchResults | null;
  let searchError: string | null;
  let projectNames: Record<string, string> = {};

  function renderFixture(
    query = 'cement',
    results: SearchResults | null = null,
    error: string | null = null,
  ) {
    queries = [];
    navigations = [];
    response = results;
    searchError = error;

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [SearchComponent],
      providers: [
        provideRouter([]),
        {
          provide: ProjectNamesService,
          useValue: {
            name: (id: string | null | undefined) => (id ? projectNames[id] : undefined),
            load: async () => undefined,
          },
        },
        {
          provide: SearchService,
          useValue: {
            results: () => response,
            status: () => (searchError ? 'error' : response ? 'ready' : 'idle'),
            loading: () => false,
            error: () => searchError,
            search: async (term: string) => {
              queries.push(term);
            },
          },
        },
      ],
    });
    const router = TestBed.inject(Router);
    router.navigate = async (...args: unknown[]) => {
      navigations.push(args);
      return true;
    };
    const fixture = TestBed.createComponent(SearchComponent);
    fixture.componentRef.setInput('q', query);
    fixture.detectChanges();
    return fixture;
  }

  function render(
    query = 'cement',
    results: SearchResults | null = null,
    error: string | null = null,
  ) {
    return renderFixture(query, results, error).componentInstance;
  }

  it('searches for the q parameter', () => {
    render('cement');
    expect(queries).toEqual(['cement']);
  });

  it('formats the result count', () => {
    const component = render('cement', { query: 'cement', total: 4, groups: [] });
    expect(component.summary()).toBe('4 results for “cement”');

    const one = render('cement', { query: 'cement', total: 1, groups: [] });
    expect(one.summary()).toBe('1 result for “cement”');
  });

  it('shows "Showing N of M" when a group is truncated', () => {
    const component = render();
    expect(component.count({ total: 5, shown: 1 })).toBe('Showing 1 of 5');
    expect(component.count({ total: 1, shown: 1 })).toBe('1');
  });

  it('reports no results only on a successful empty response, never alongside an error', () => {
    const component = render('helicopter', { query: 'helicopter', total: 0, groups: [] });
    expect(component.empty()).toBe(true);

    const errored = render('helicopter', null, 'Could not search.');
    expect(errored.empty()).toBe(false);
  });

  it('debounces subsequent query updates', () => {
    vi.useFakeTimers();
    try {
      const fixture = renderFixture('c');
      expect(queries).toEqual(['c']);

      fixture.componentRef.setInput('q', 'ce');
      fixture.detectChanges();
      fixture.componentRef.setInput('q', 'cem');
      fixture.detectChanges();
      expect(queries).toEqual(['c']);

      vi.advanceTimersByTime(300);
      expect(queries).toEqual(['c', 'cem']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('formats an amount only for hits that have one', () => {
    const component = render();
    expect(
      component.money({
        id: 'e1',
        title: 'Cement',
        detail: '',
        amount: 76_500_00,
        currency_code: 'NGN',
        currency_exponent: 2,
      }),
    ).toContain('76,500');
    expect(component.money({ id: 'v1', title: 'A vendor', detail: '' })).toBe('');
  });

  it('links each result to its record, opening expenses in their project', () => {
    const component = render();
    const hit = { id: 'x1', title: 'A', detail: '', project_id: 'p1' };

    expect(component.label('lands')).toBe('Land');
    expect(component.route({ kind: 'projects', hit }).commands).toEqual(['/projects', 'x1']);
    expect(component.route({ kind: 'lands', hit }).commands).toEqual(['/lands', 'x1']);
    expect(component.route({ kind: 'expenses', hit })).toEqual({
      commands: ['/projects', 'p1', 'expenses'],
      queryParams: { expense: 'x1' },
    });
    expect(component.route({ kind: 'vendors', hit }).commands).toEqual(['/vendors', 'x1']);
    expect(component.route({ kind: 'people', hit }).commands).toEqual(['/people', 'x1']);
    expect(component.route({ kind: 'items', hit }).commands).toEqual(['/items', 'x1']);
  });

  it('renders each group with a heading, a count and links to its hits', () => {
    const fixture = renderFixture('cement', results());
    const element = fixture.nativeElement as HTMLElement;

    const headings = [...element.querySelectorAll('h2')].map((h) =>
      [...h.querySelectorAll('span')].map((span) => span.textContent?.trim()),
    );
    expect(headings).toEqual([
      ['Expenses', '1'],
      ['Vendors', 'Showing 1 of 3'],
    ]);

    const links = [...element.querySelectorAll<HTMLAnchorElement>('a.hit')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/projects/p1/expenses?expense=e1',
      '/vendors/v1',
    ]);
    expect(links[0].textContent).toContain('76,500');
  });

  it('filters the groups by kind and falls back to All when the kind has no hits', () => {
    const fixture = renderFixture('cement', results());
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    const chips = [...element.querySelectorAll<HTMLButtonElement>('.filters .chip')];
    expect(chips.map((chip) => chip.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'All 4',
      'Expenses 1',
      'Vendors 3',
    ]);
    expect(chips[0].getAttribute('aria-pressed')).toBe('true');

    chips[2].click();
    fixture.detectChanges();
    expect(component.visibleGroups().map((g) => g.kind)).toEqual(['vendors']);
    expect(chips[2].getAttribute('aria-pressed')).toBe('true');

    component.kind.set('people');
    expect(component.activeKind()).toBe('all');
    expect(component.visibleGroups()).toHaveLength(2);
  });

  it('names the project, vendor and day under an expense', () => {
    projectNames = { p1: 'Jacaranda Close, Ewuru' };
    try {
      const component = render();
      const hit = {
        id: 'e1',
        title: 'Cement',
        detail: 'Corner Depot Cement',
        project_id: 'p1',
        spent_on: `${new Date().getFullYear()}-11-12`,
      };
      expect(component.detail({ kind: 'expenses', hit })).toBe(
        'Jacaranda Close, Ewuru · Corner Depot Cement · 12 Nov',
      );
      expect(
        component.detail({ kind: 'expenses', hit: { ...hit, detail: 'Jacaranda Close, Ewuru' } }),
      ).toBe('Jacaranda Close, Ewuru · 12 Nov');
    } finally {
      projectNames = {};
    }
  });

  it('lists items, vendors and people in one section naming each record type', () => {
    const fixture = renderFixture('cement', {
      query: 'cement',
      total: 2,
      groups: [
        group('vendors', [{ id: 'v1', title: 'Corner Depot Cement', detail: 'cement' }]),
        group('items', [{ id: 'i1', title: 'Cement', detail: 'bag' }]),
      ],
    });
    const element = fixture.nativeElement as HTMLElement;

    expect([...element.querySelectorAll('h2 span:first-child')].map((s) => s.textContent)).toEqual([
      'Items and Vendors',
    ]);
    expect(
      [...element.querySelectorAll('.hit-detail')].map((line) => line.textContent?.trim()),
    ).toEqual(['Item · per bag', 'Vendor · cement']);

    const chips = [...element.querySelectorAll<HTMLButtonElement>('.filters .chip')];
    expect(chips.map((chip) => chip.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'All 2',
      'Items 1',
      'Vendors 1',
    ]);
    chips[1].click();
    fixture.detectChanges();
    expect([...element.querySelectorAll('h2 span:first-child')].map((s) => s.textContent)).toEqual([
      'Items',
    ]);
    expect(element.querySelector('.hit-detail')?.textContent?.trim()).toBe('per bag');
  });

  it('searches as the user types and keeps the query in the URL', () => {
    vi.useFakeTimers();
    try {
      const fixture = renderFixture('cement');
      const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        'input[type="search"]',
      )!;
      expect(input.value).toBe('cement');

      input.value = 'sand';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      vi.advanceTimersByTime(300);

      expect(queries).toEqual(['cement', 'sand']);
      expect(navigations).toHaveLength(1);
      expect(navigations[0][1]).toMatchObject({ queryParams: { q: 'sand' }, replaceUrl: true });
    } finally {
      vi.useRealTimers();
    }
  });

  it('announces errors and does not show the empty state with them', () => {
    const fixture = renderFixture('cement', null, 'Could not search.');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Could not search.');
    expect(element.textContent).not.toContain('No results');
  });
});

function results(): SearchResults {
  return {
    query: 'cement',
    total: 4,
    groups: [
      group('expenses', [
        {
          id: 'e1',
          title: 'Cement',
          detail: 'Jacaranda Close',
          project_id: 'p1',
          amount: 76_500_00,
          currency_code: 'NGN',
          currency_exponent: 2,
        },
      ]),
      group('vendors', [{ id: 'v1', title: 'Corner Depot', detail: 'Cement' }], 3),
      group('people', []),
    ],
  };
}
