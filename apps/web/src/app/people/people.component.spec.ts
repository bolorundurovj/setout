import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { PersonRead } from '@setout/api-client';
import type { RequestStatus } from '../ui/request-status';
import { PeopleComponent } from './people.component';
import { PersonService } from './person.service';

function person(overrides: Partial<PersonRead> = {}): PersonRead {
  return {
    id: 'pe1',
    name: 'A Person',
    role: 'a role',
    phone: null,
    notes: null,
    expense_count: 2,
    totals: [
      { currency_code: 'NGN', currency_exponent: 2, expense_count: 2, spent_amount: 37_500_00 },
    ],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

describe('PeopleComponent', () => {
  let rows: PersonRead[];
  let loads: { search?: string; archived?: boolean }[];
  let navigations: unknown[][];

  let fixture: ComponentFixture<PeopleComponent>;

  function render(initial: PersonRead[] = [person()], status: RequestStatus = 'ready') {
    rows = initial;
    loads = [];
    navigations = [];

    const people = {
      people: () => rows,
      total: () => rows.length,
      page: () => 1,
      choices: () => rows,
      status: () => status,
      loading: () => false,
      saving: () => false,
      error: () => null,
      load: async (search?: string, includeArchived?: boolean) =>
        void loads.push({ search, archived: includeArchived }),
      goTo: async () => undefined,
      loadChoices: async () => undefined,
      add: async () => null,
      edit: async () => null,
      archive: async () => undefined,
      restore: async () => undefined,
      get: async () => null,
      expenseSummary: async () => null,
      allBalances: async () => null,
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PeopleComponent],
      providers: [provideRouter([]), { provide: PersonService, useValue: people }],
    });
    TestBed.inject(Router).navigate = (...args: unknown[]) => {
      navigations.push(args);
      return Promise.resolve(true);
    };
    fixture = TestBed.createComponent(PeopleComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('requests archived people only when the toggle is on', async () => {
    const component = render();
    await component.setIncludeArchived(true);

    expect(loads[1]).toEqual({ search: '', archived: true });
  });

  it('opens a person', () => {
    render().open('pe1');
    expect(navigations[0][0]).toEqual(['/people', 'pe1']);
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

  it('opens the new person form', () => {
    render().newPerson();
    expect(navigations[0][0]).toEqual(['/people/new']);
  });

  it('formats a total in its own currency', () => {
    const component = render();
    expect(component.formatSpent(person().totals[0])).toContain('37,500');
  });

  it('shows Loading instead of No people yet until the first load finishes', () => {
    render([], 'loading');
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Loading people…');
    expect(text).not.toContain('No people yet.');
  });

  it('shows No people yet once an empty list loads', () => {
    render([], 'ready');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No people yet.');
  });

  it('shows neither the empty state nor Loading when the load fails', () => {
    render([], 'error');
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).not.toContain('No people yet.');
    expect(text).not.toContain('Loading people…');
  });

  it('shows the advance held per currency and who holds or is owed money', () => {
    const component = render();
    const row = (project: string, currency: string, balance: number) => ({
      person_id: 'pe1',
      person_name: 'A Person',
      project_id: project,
      project_name: project,
      currency_code: currency,
      currency_exponent: 2,
      advanced_amount: 0,
      spent_amount: 0,
      balance_amount: balance,
    });
    component.balances.set(
      new Map([
        [
          'pe1',
          [
            row('Jacaranda', 'NGN', 30_000_00),
            row('Palm', 'NGN', 2_500_00),
            row('Lekki', 'USD', -50_00),
          ],
        ],
      ]),
    );
    const held = component.heldBy('pe1');
    expect(held.map((h) => [h.currency_code, h.amount])).toEqual([['NGN', 32_500_00]]);
    expect(component.money(held[0])).toContain('32,500');
    expect(component.subtitle(person())).toBe(
      'a role · Holds an advance on Jacaranda, Palm · Is owed money on Lekki',
    );
    expect(component.heldBy('nobody')).toEqual([]);
  });
});
