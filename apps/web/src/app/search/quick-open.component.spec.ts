import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Api, type SearchResults } from '@setout/api-client';
import { NewExpenseService } from '../expenses/new-expense.service';
import { QuickOpenComponent } from './quick-open.component';

const RESULTS: SearchResults = {
  query: 'cement',
  total: 2,
  groups: [
    {
      kind: 'expenses',
      total: 1,
      hits: [
        {
          id: 'e1',
          title: '12 bags of cement',
          detail: 'Jacaranda Close',
          project_id: 'p1',
          amount: 11_400_000,
          currency_code: 'NGN',
          currency_exponent: 2,
          spent_on: '2026-11-12',
        },
      ],
    },
    {
      kind: 'vendors',
      total: 1,
      hits: [{ id: 'v1', title: 'Corner Depot Cement', detail: 'Mrs Hauwa' }],
    },
  ],
};

const MIXED: SearchResults = {
  query: 'cement',
  total: 2,
  groups: [
    { kind: 'vendors', total: 1, hits: [{ id: 'v1', title: 'Corner Depot', detail: 'cement' }] },
    { kind: 'items', total: 1, hits: [{ id: 'i1', title: 'Cement', detail: 'bag' }] },
  ],
};

describe('QuickOpenComponent', () => {
  let invoke: ReturnType<typeof vi.fn>;
  let newExpense: ReturnType<typeof vi.fn>;

  function render(results: SearchResults = RESULTS) {
    invoke = vi.fn().mockResolvedValue(results);
    newExpense = vi.fn();
    TestBed.configureTestingModule({
      imports: [QuickOpenComponent],
      providers: [
        provideRouter([]),
        { provide: Api, useValue: { invoke } },
        { provide: NewExpenseService, useValue: { open: newExpense } },
      ],
    });
    const fixture = TestBed.createComponent(QuickOpenComponent);
    fixture.detectChanges();
    return fixture;
  }

  async function type(fixture: ReturnType<typeof render>, value: string) {
    vi.useFakeTimers();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    await fixture.whenStable();
    fixture.detectChanges();
    return input;
  }

  it('offers New Expense before anything is typed', () => {
    const fixture = render();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('input')?.getAttribute('aria-label')).toBe('Search Setout');
    expect(
      [...element.querySelectorAll('.row .title')].map((row) => row.textContent?.trim()),
    ).toEqual(['New Expense']);
  });

  it('groups results and adds a row for the full results page', async () => {
    const fixture = render();
    await type(fixture, 'cement');
    const element = fixture.nativeElement as HTMLElement;

    expect(invoke).toHaveBeenCalledWith(expect.anything(), { q: 'cement' });
    const labels = [...element.querySelectorAll('.section-label')].map((label) =>
      label.textContent?.trim(),
    );
    expect(labels).toEqual(['Expenses', 'Vendors', 'Actions']);
    expect(element.textContent).toContain('See All Results for “cement”');
    expect(element.textContent).toContain('Enter on this row');
  });

  it('lists items and vendors together, each row naming its record type', async () => {
    const fixture = render(MIXED);
    await type(fixture, 'cement');
    const element = fixture.nativeElement as HTMLElement;

    const labels = [...element.querySelectorAll('.section-label')].map((label) =>
      label.textContent?.trim(),
    );
    expect(labels).toEqual(['Items and Vendors', 'Actions']);
    expect(
      [...element.querySelectorAll('.detail')].map((line) => line.textContent?.trim()),
    ).toEqual(['Item · per bag', 'Vendor · cement']);
  });

  it('moves with the arrow keys and opens the active row with Enter', async () => {
    const fixture = render();
    const input = await type(fixture, 'cement');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(closed).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/vendors', 'v1'], { queryParams: undefined });
  });

  it('opens an expense in its project', async () => {
    const fixture = render();
    const input = await type(fixture, 'cement');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(navigate).toHaveBeenCalledWith(['/projects', 'p1', 'expenses'], {
      queryParams: { expense: 'e1' },
    });
  });

  it('runs New Expense from the actions', () => {
    const fixture = render();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input')!;

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(newExpense).toHaveBeenCalled();
  });
});
