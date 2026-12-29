import { TestBed } from '@angular/core/testing';
import type { AgreementRead, ExpenseRead, ProjectRead } from '@setout/api-client';
import { provideRouter } from '@angular/router';
import { ToastService, type ToastOptions } from '../toast.service';
import { ExpenseService } from '../expenses/expense.service';
import { VendorService } from '../vendors/vendor.service';
import { AgreementService } from './agreement.service';
import { AgreementsComponent } from './agreements.component';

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

function agreement(over: Partial<AgreementRead> = {}): AgreementRead {
  return {
    id: 'a1',
    project_id: 'p1',
    vendor_id: 'v1',
    vendor_name: 'Idris Bricklaying',
    description: 'Block work',
    agreed_amount: 22_300_000,
    paid_amount: 0,
    balance_amount: 22_300_000,
    notes: null,
    attachment_count: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...over,
  };
}

describe('AgreementsComponent', () => {
  let created: unknown[][];
  let archivedIds: string[];
  let restoredIds: string[];
  let toasts: { message: string; options?: ToastOptions }[];
  let agreementExpenses: unknown[][];
  let expensesByAgreement: Record<string, Partial<ExpenseRead>[]> = {};

  function render(rows: AgreementRead[] = [], balances: unknown[] = []) {
    created = [];
    archivedIds = [];
    restoredIds = [];
    toasts = [];
    agreementExpenses = [];
    const service = {
      agreements: () => rows,
      advances: () => [],
      balances: () => balances,
      status: () => 'ready',
      balancesStatus: () => 'ready',
      balancesTotal: () => balances.length,
      agreementExpenses: () => expensesByAgreement,
      categoryNames: () => new Map([['c1', 'Structure and exterior']]),
      agreementTotal: () => rows.length,
      advanceTotal: () => 0,
      hasMore: () => false,
      loadAll: async () => undefined,
      loadMore: async () => undefined,
      saving: () => false,
      error: () => null,
      agreedTotal: () => rows.reduce((t, r) => t + r.agreed_amount, 0),
      balanceTotal: () => rows.reduce((t, r) => t + r.balance_amount, 0),
      load: async () => undefined,
      loadAdvances: async () => undefined,
      loadBalances: async () => undefined,
      create: async (...args: unknown[]) => {
        created.push(args);
        return agreement();
      },
      edit: async () => agreement(),
      archive: async (id: string) => {
        archivedIds.push(id);
      },
      restore: async (id: string) => {
        restoredIds.push(id);
        return agreement({ id });
      },
      archiveAdvance: async () => undefined,
      delete: async () => undefined,
      deleteAdvance: async () => undefined,
    };
    const choiceServiceStub = {
      vendors: () => [],
      people: () => [],
      choices: () => [],
      choicesTotal: () => 0,
      choicesHasMore: () => false,
      choicesLoading: () => false,
      load: async () => undefined,
      loadChoices: async () => undefined,
      loadMoreChoices: async () => undefined,
    };
    const expenses = {
      error: () => null,
      add: async (...args: unknown[]) => {
        agreementExpenses.push(args);
        return { id: 'e1', description: agreement().description };
      },
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AgreementsComponent],
      providers: [
        { provide: AgreementService, useValue: service },
        { provide: ExpenseService, useValue: expenses },
        { provide: VendorService, useValue: choiceServiceStub },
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
    const fixture = TestBed.createComponent(AgreementsComponent);
    fixture.componentRef.setInput('project', project);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('totals the balance across agreements', () => {
    const component = render([
      agreement({ balance_amount: 6_000_000 }),
      agreement({ id: 'a2', balance_amount: 1_000_000 }),
    ]);
    expect(component.agreements.balanceTotal()).toBe(7_000_000);
  });

  it('computes the paid percentage capped at 100', () => {
    const component = render();
    expect(component.paidPercent(agreement({ agreed_amount: 1000, paid_amount: 250 }))).toBe(25);
    expect(component.paidPercent(agreement({ agreed_amount: 1000, paid_amount: 5000 }))).toBe(100);
    expect(component.paidPercent(agreement({ agreed_amount: 0, paid_amount: 500 }))).toBe(0);
  });

  it('marks an agreement settled once the balance is zero', () => {
    const component = render();
    expect(component.settled(agreement({ balance_amount: 0 }))).toBe(true);
    expect(component.settled(agreement({ balance_amount: 1 }))).toBe(false);
  });

  it('does not save an agreement without a vendor and an agreed amount', async () => {
    const component = render();
    expect(component.canSave()).toBe(false);

    component.vendorId.set('v1');
    component.description.set('Block work');
    expect(component.canSave()).toBe(false);

    component.agreedAmount.set('223000');
    expect(component.canSave()).toBe(true);

    await component.save();
    expect(created[0][1]).toEqual({
      vendor_id: 'v1',
      description: 'Block work',
      agreed_amount: 22_300_000,
    });
  });

  it('records an expense assigned to the agreement', async () => {
    const component = render([agreement()]);
    component.startExpense('a1');
    component.expenseAmount.set('70000');
    expect(component.canSaveExpense()).toBe(true);

    await component.saveExpense(agreement());

    expect(agreementExpenses.length).toBe(1);
    const body = agreementExpenses[0][1] as Record<string, unknown>;
    expect(body['agreement_id']).toBe('a1');
    expect(body['amount']).toBe(7_000_000);
    expect(body['vendor_id']).toBe('v1');
  });

  it('rejects a blank or zero expense', () => {
    const component = render([agreement()]);
    component.startExpense('a1');
    expect(component.canSaveExpense()).toBe(false);
    component.expenseAmount.set('0');
    expect(component.canSaveExpense()).toBe(false);
  });

  it('archives without a confirmation and offers Undo in the toast', async () => {
    const component = render([agreement()]);
    await component.archive(agreement());
    expect(archivedIds).toEqual(['a1']);
    expect(toasts[0].options?.action?.label).toBe('Undo');

    toasts[0].options?.action?.run();
    await Promise.resolve();
    expect(restoredIds).toEqual(['a1']);
  });

  it('names the category when every payment shares one', () => {
    expensesByAgreement = {
      a1: [
        { id: 'e1', category_id: 'c1' },
        { id: 'e2', category_id: 'c1' },
      ],
    };
    const component = render();
    expect(component.categoryOf('a1')).toBe('Structure and exterior');
    expensesByAgreement = {
      a1: [
        { id: 'e1', category_id: 'c1' },
        { id: 'e2', category_id: null },
      ],
    };
    expect(component.categoryOf('a1')).toBeNull();
    expensesByAgreement = {};
  });

  it('opens one drawer at a time', () => {
    const component = render([agreement()]);
    component.startEdit(agreement());
    expect(component.drawerTitle()).toBe('Edit Agreement');
    component.startExpense('a1');
    expect(component.editing()).toBeNull();
    expect(component.drawerTitle()).toBe('Record Payment');
    component.closeDrawer();
    expect(component.drawerOpen()).toBe(false);
  });
});
