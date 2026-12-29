import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { AdvanceRead, PersonBalance, ProjectRead } from '@setout/api-client';
import { PersonService } from '../people/person.service';
import { ToastService, type ToastOptions } from '../toast.service';
import { AdvancesComponent } from './advances.component';
import { AgreementService } from './agreement.service';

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

function advance(over: Partial<AdvanceRead> = {}): AdvanceRead {
  return {
    id: 'ad1',
    project_id: 'p1',
    person_id: 'pe1',
    person_name: 'Ngozi Okafor',
    amount: 8_000_000,
    given_on: '2026-11-15',
    notes: null,
    created_at: '2026-11-15T00:00:00Z',
    updated_at: '2026-11-15T00:00:00Z',
    archived_at: null,
    ...over,
  };
}

function balance(over: Partial<PersonBalance> = {}): PersonBalance {
  return {
    person_id: 'pe1',
    person_name: 'Ngozi Okafor',
    project_id: 'p1',
    currency_code: 'NGN',
    currency_exponent: 2,
    advanced_amount: 8_000_000,
    spent_amount: 4_750_000,
    balance_amount: 3_250_000,
    ...over,
  };
}

describe('AdvancesComponent', () => {
  let created: unknown[][];
  let archived: string[];
  let restored: string[];
  let toasts: { message: string; options?: ToastOptions }[];
  let fixture: ComponentFixture<AdvancesComponent>;

  let paidCounts: Record<string, number> = {};

  function render(advances: AdvanceRead[] = [], balances: PersonBalance[] = []) {
    created = [];
    archived = [];
    restored = [];
    toasts = [];
    const service = {
      advances: () => advances,
      balances: () => balances,
      balancesStatus: () => 'ready',
      balancesTotal: () => balances.length,
      paidCounts: () => paidCounts,
      saving: () => false,
      error: () => null,
      loadAdvances: async () => undefined,
      loadBalances: async () => undefined,
      createAdvance: async (...args: unknown[]) => {
        created.push(args);
        return advance();
      },
      editAdvance: async () => advance(),
      archiveAdvance: async (_projectId: string, id: string) => {
        archived.push(id);
      },
      restoreAdvance: async (_projectId: string, id: string) => {
        restored.push(id);
        return advance({ id });
      },
      deleteAdvance: async () => undefined,
    };
    const people = {
      choices: () => [],
      choicesTotal: () => 0,
      choicesHasMore: () => false,
      choicesLoading: () => false,
      loadChoices: async () => undefined,
      loadMoreChoices: async () => undefined,
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AdvancesComponent],
      providers: [
        provideRouter([]),
        { provide: AgreementService, useValue: service },
        { provide: PersonService, useValue: people },
        {
          provide: ToastService,
          useValue: {
            show: (message: string, _type?: string, options?: ToastOptions) =>
              toasts.push({ message, options }),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(AdvancesComponent);
    fixture.componentRef.setInput('project', project);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('does not issue an advance without a person and an amount', async () => {
    const component = render();
    expect(component.canSaveAdvance()).toBe(false);

    component.personId.set('pe1');
    component.advanceAmount.set('100000');
    expect(component.canSaveAdvance()).toBe(true);

    await component.saveAdvance();
    expect(created[0][1]).toEqual({ person_id: 'pe1', amount: 10_000_000 });
  });

  it('shows what is still held and what has been spent on the person card', () => {
    render([advance()], [balance()]);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('still held');
    expect(text).toContain('spent');
    expect(text).toContain('Given');
  });

  it('says how many expenses were paid from the advance', () => {
    paidCounts = { [balance().person_id]: 1 };
    const component = render([advance()], [balance()]);
    expect(component.givenSummary(balance())).toContain('1 expense paid from it');
    paidCounts = {};
  });

  it('labels a negative balance as owed to the person', () => {
    const component = render();
    expect(component.heldLabel(balance({ balance_amount: 3_250_000 }))).toBe('still held');
    expect(component.heldLabel(balance({ balance_amount: -1_100_000 }))).toBe('owed to them');
  });

  it('caps the spent meter at 100 percent', () => {
    const component = render();
    expect(component.spentPercent(balance({ advanced_amount: 1000, spent_amount: 250 }))).toBe(25);
    expect(component.spentPercent(balance({ advanced_amount: 1000, spent_amount: 5000 }))).toBe(
      100,
    );
    expect(component.spentPercent(balance({ advanced_amount: 0, spent_amount: 0 }))).toBe(0);
  });

  it('groups only active advances under each person', () => {
    const component = render(
      [
        advance({ id: 'ad1' }),
        advance({ id: 'ad2' }),
        advance({ id: 'ad3', archived_at: '2026-12-01T00:00:00Z' }),
        advance({ id: 'ad4', person_id: 'pe2', person_name: 'Musa Bello' }),
      ],
      [balance()],
    );
    expect(component.advancesFor('pe1').map((row) => row.id)).toEqual(['ad1', 'ad2']);
    expect(component.archivedAdvances().map((row) => row.id)).toEqual(['ad3']);
  });

  it('archives an advance with Undo in the toast', async () => {
    const component = render([advance()], [balance()]);
    await component.archiveAdvance(advance());
    expect(archived).toEqual(['ad1']);
    expect(toasts[0].options?.action?.label).toBe('Undo');

    toasts[0].options?.action?.run();
    expect(restored).toEqual(['ad1']);
  });
});
