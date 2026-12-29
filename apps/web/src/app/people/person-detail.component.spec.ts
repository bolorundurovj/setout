import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import type { PersonExpenseSummary, PersonRead } from '@setout/api-client';
import { ChangeService } from '../changes/change.service';
import { ToastService } from '../toast.service';
import { PersonDetailComponent } from './person-detail.component';
import type { RecordExpense } from '../vendors/record-expenses';
import { type PersonAdvance, PersonService, type PersonProjectBalance } from './person.service';

function expense(overrides: Partial<RecordExpense> = {}): RecordExpense {
  return {
    id: 'e1',
    project_id: 'p1',
    project_name: 'Jacaranda Close, Ewuru',
    currency_code: 'NGN',
    currency_exponent: 2,
    description: 'Paid on site',
    amount: 47_500_00,
    quantity: null,
    unit_rate: null,
    spent_on: '2026-12-06',
    item_id: null,
    vendor_id: null,
    paid_by_id: 'pe1',
    category_id: null,
    agreement_id: null,
    cost_type: null,
    notes: null,
    attachment_count: 0,
    created_at: '2026-12-06T00:00:00Z',
    updated_at: '2026-12-06T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

function advance(overrides: Partial<PersonAdvance> = {}): PersonAdvance {
  return {
    id: 'a1',
    person_id: 'pe1',
    person_name: 'A Person',
    project_id: 'p1',
    project_name: 'Jacaranda Close, Ewuru',
    currency_code: 'NGN',
    currency_exponent: 2,
    amount: 80_000_00,
    given_on: '2026-11-15',
    notes: null,
    created_at: '2026-11-15T00:00:00Z',
    updated_at: '2026-11-15T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

function person(overrides: Partial<PersonRead> = {}): PersonRead {
  return {
    id: 'pe1',
    name: 'A Person',
    role: 'a role',
    phone: '0000 000 0000',
    notes: null,
    expense_count: 2,
    totals: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

const summary: PersonExpenseSummary = {
  person_id: 'pe1',
  name: 'A Person',
  projects: [
    {
      project_id: 'p1',
      project_name: 'First project',
      currency_code: 'NGN',
      currency_exponent: 2,
      expense_count: 2,
      spent_amount: 37_500_00,
    },
  ],
};

function balance(overrides: Partial<PersonProjectBalance> = {}): PersonProjectBalance {
  return {
    person_id: 'pe1',
    person_name: 'A Person',
    project_id: 'p1',
    project_name: 'Jacaranda Close, Ewuru',
    currency_code: 'NGN',
    currency_exponent: 2,
    advanced_amount: 80_000_00,
    spent_amount: 47_500_00,
    balance_amount: 32_500_00,
    ...overrides,
  };
}

const changeServiceStub = {
  forTarget: () => ({ rows: [], total: 0, loading: false }),
  status: () => 'ready',
  load: async () => undefined,
  loadMore: async () => undefined,
};

describe('PersonDetailComponent', () => {
  let fixture: ComponentFixture<PersonDetailComponent>;
  let toastActions: { label: string; run: () => void }[];
  let edits: unknown[];
  let archived: string[];
  let restored: string[];
  let toasts: { message: string; type: string }[];
  let navigations: unknown[][];

  async function render(
    current: PersonRead | null = person(),
    balances: PersonProjectBalance[] | null = [balance()],
    expenses: RecordExpense[] | null = [expense()],
    advances: PersonAdvance[] | null = [advance()],
  ) {
    toastActions = [];
    edits = [];
    archived = [];
    restored = [];
    toasts = [];
    navigations = [];

    const people = {
      error: () => null,
      get: async () => current,
      expenseSummary: async () => (current ? summary : null),
      activity: async () => ({ balances, expenses, advances }),
      edit: async (_id: string, body: unknown) => void edits.push(body),
      archive: async (id: string) => void archived.push(id),
      restore: async (id: string) => void restored.push(id),
      delete: async () => undefined,
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PersonDetailComponent],
      providers: [
        provideRouter([]),
        { provide: PersonService, useValue: people },
        { provide: ChangeService, useValue: changeServiceStub },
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
      ],
    });
    const router = TestBed.inject(Router);
    router.navigate = (...args: unknown[]) => {
      navigations.push(args);
      return Promise.resolve(true);
    };

    fixture = TestBed.createComponent(PersonDetailComponent);
    fixture.componentRef.setInput('id', 'pe1');
    fixture.detectChanges();
    const component = fixture.componentInstance;
    await component.load();
    return component;
  }

  it('loads the person and their expense summary', async () => {
    const component = await render();
    expect(component.person()?.name).toBe('A Person');
    expect(component.expenseSummary()?.projects.length).toBe(1);
    expect(component.loading()).toBe(false);
  });

  it('displays the person phone number on person detail', async () => {
    await render(person({ phone: '+234 800 123 4567' }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('+234 800 123 4567');
  });

  it('shows the advance figures when there is one currency', async () => {
    await render();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Advance Given');
    expect(text).toContain('Spent from It');
    expect(text).toContain('Still Held');
    expect(text).toContain('32,500');
    expect(text).not.toContain('Still Held, NGN');
  });

  it('nets advances within a currency and keeps currencies apart', async () => {
    const component = await render(person(), [
      balance(),
      balance({
        project_id: 'p2',
        project_name: 'Palm Ridge Bungalow',
        advanced_amount: 0,
        spent_amount: 12_000_00,
        balance_amount: -12_000_00,
      }),
      balance({
        project_id: 'p3',
        project_name: 'Lekki Flat',
        currency_code: 'USD',
        advanced_amount: 500_00,
        spent_amount: 600_00,
        balance_amount: -100_00,
      }),
    ]);
    fixture.detectChanges();
    const stats = component.advanceStats();
    expect(stats.map((s) => s.balance.currency_code)).toEqual(['NGN', 'USD']);
    expect(stats[0].balance.amount).toBe(20_500_00);
    expect(stats[1].balance.amount).toBe(-100_00);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Still Held, NGN');
    expect(text).toContain('Owed to Them, USD');
  });

  it('shows what they paid when there are no advances', async () => {
    await render(person(), []);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Paid');
    expect(text).toContain('37,500');
    expect(text).toContain('Expenses Paid');
  });

  it('lists each expense paid and each advance', async () => {
    await render();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Paid on site · 6 Dec');
    expect(text).toContain('Advance · 15 Nov');
    expect(text).toContain('47,500');
    expect(text).toContain('80,000');
  });

  it('describes who they spend for in the subtitle', async () => {
    const component = await render(person({ role: null }));
    expect(component.subtitle(person({ role: null }))).toBe(
      'Spends on your behalf on Jacaranda Close, Ewuru',
    );
    expect(component.subtitle(person({ archived_at: '2026-02-01T00:00:00Z' }))).toContain(
      'a role · ',
    );
  });

  it('shows an error when the expenses fail to load', async () => {
    await render(person(), [balance()], null);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Could not load the expenses.',
    );
  });

  it('opens the change history in a drawer', async () => {
    const component = await render();
    fixture.detectChanges();
    const button = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (b) => b.textContent?.includes('Change History'),
    );
    button?.click();
    expect(component.historyOpen()).toBe(true);
  });

  it('shows an error when the balances fail to load', async () => {
    await render(person(), null);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Could not load the advances.',
    );
  });

  it('offers Undo after archiving', async () => {
    const component = await render();
    await component.archive();
    expect(toastActions[0]?.label).toBe('Undo');
    toastActions[0]?.run();
    await Promise.resolve();
    expect(restored).toEqual(['pe1']);
  });

  it('opens the edit form', async () => {
    (await render()).edit();
    expect(navigations[0][0]).toEqual(['/people', 'pe1', 'edit']);
  });

  it('archives and restores', async () => {
    const component = await render();
    await component.archive();
    await component.restore();

    expect(archived).toEqual(['pe1']);
    expect(restored).toEqual(['pe1']);
  });

  it('formats a project row in the project currency', async () => {
    const component = await render();
    expect(component.formatSpent(summary.projects[0])).toContain('37,500');
  });

  it('shows no person when the person is not found', async () => {
    const component = await render(null);
    expect(component.person()).toBeNull();
  });

  it('shows the person name in the page title', async () => {
    await render(person({ name: 'Aunty Ngozi' }));
    TestBed.tick();
    expect(TestBed.inject(Title).getTitle()).toBe('Aunty Ngozi · Setout');
  });

  it('keeps the page title when the person is not found', async () => {
    TestBed.inject(Title).setTitle('Person · Setout');
    await render(null);
    TestBed.tick();
    expect(TestBed.inject(Title).getTitle()).toBe('Person · Setout');
  });
});
