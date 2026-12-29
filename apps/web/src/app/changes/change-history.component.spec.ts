import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ChangeRead } from '@setout/api-client';
import type { RequestStatus } from '../ui/request-status';
import { ChangeList, ChangeService, ChangeTarget } from './change.service';
import { ChangeHistoryComponent } from './change-history.component';

function change(over: Partial<ChangeRead> = {}): ChangeRead {
  return {
    id: 'c1',
    entity: 'expense',
    entity_id: 'e1',
    entity_name: 'Cement',
    project_id: 'p1',
    action: 'update',
    fields: [{ name: 'amount', before: 100_00, after: 150_00 }],
    user_name: 'Admin',
    created_at: '2026-10-25T09:30:00Z',
    ...over,
  } as ChangeRead;
}

describe('ChangeHistoryComponent', () => {
  let list: ReturnType<typeof signal<ChangeList>>;
  let status: ReturnType<typeof signal<RequestStatus>>;
  let loads: ChangeTarget[];

  function render(target: ChangeTarget = { entity: 'expense', id: 'e1' }) {
    list = signal<ChangeList>({ rows: [], total: 0, loading: false });
    status = signal<RequestStatus>('ready');
    loads = [];
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ChangeHistoryComponent],
      providers: [
        provideRouter([]),
        {
          provide: ChangeService,
          useValue: {
            error: () => null,
            forTarget: () => list(),
            status: () => status(),
            load: async (requested: ChangeTarget) => void loads.push(requested),
            loadMore: async () => undefined,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ChangeHistoryComponent);
    fixture.componentRef.setInput('target', target);
    fixture.componentRef.setInput('exponent', 2);
    fixture.detectChanges();
    return fixture;
  }

  it('loads the change history of its target once', () => {
    const fixture = render();
    list.set({ rows: [change()], total: 1, loading: false });
    fixture.detectChanges();

    expect(loads).toEqual([{ entity: 'expense', id: 'e1' }]);
  });

  it('shows No changes recorded when there are none', () => {
    const element = render().nativeElement as HTMLElement;
    expect(element.textContent).toContain('No changes recorded.');
  });

  it('shows nothing before the first load starts', () => {
    const fixture = render();
    status.set('idle');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'No changes recorded.',
    );
  });

  it('shows the load error instead of No changes recorded', () => {
    const fixture = render();
    status.set('error');
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Could not load the change history.');
    expect(text).not.toContain('No changes recorded.');
  });

  it('formats amounts with the currency exponent and labels fields', () => {
    const fixture = render();
    list.set({ rows: [change()], total: 1, loading: false });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Updated');
    expect(text).toContain('Amount');
    expect(text).toContain('100 → 150');
  });

  it('names Setout when no user made the change', () => {
    const component = render().componentInstance;
    expect(component.who(change({ user_name: null }))).toBe('Setout');
  });

  it('shows Not set for an empty value and no field lines for an archive', () => {
    const component = render().componentInstance;
    const created = change({
      action: 'create',
      fields: [{ name: 'notes', before: null, after: null }],
    });

    expect(component.lines(created)).toEqual([{ label: 'Notes', before: null, after: 'Not set' }]);
    expect(component.lines(change({ action: 'archive' }))).toEqual([]);
  });

  it('names the record type and record in the project feed', () => {
    const fixture = render({ projectId: 'p1' });
    list.set({
      rows: [change({ entity: 'budget_item', entity_name: 'Blocks' })],
      total: 1,
      loading: false,
    });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Budget item edited: Blocks');
    expect(text).toContain('Amount: 100 → 150');
  });

  it('shows each edited field with its old and new value in the feed', () => {
    const component = render({ projectId: 'p1' }).componentInstance;
    expect(component.details(change())).toEqual(['Amount: 100 → 150']);
    expect(
      component.details(
        change({ entity: 'project', fields: [{ name: 'land_id', before: null, after: 'Plot 4' }] }),
      ),
    ).toEqual(['Land record: none → Plot 4']);
  });

  it('reads a land record link on a project as a sentence that links the record', () => {
    const fixture = render({ projectId: 'p1' });
    fixture.componentRef.setInput('land', { id: 'l1', name: 'Plot 4' });
    const linked = change({
      entity: 'project',
      entity_name: 'Jacaranda Close',
      fields: [{ name: 'land_id', before: null, after: 'Plot 4' }],
    });
    list.set({ rows: [linked], total: 1, loading: false });
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.headline(linked)).toBe('Project');
    expect(component.phrase(linked)).toBe('linked to land record');
    expect(component.subject(linked)).toBe('Plot 4');
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.headline')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Project linked to land record Plot 4',
    );
    expect(element.querySelector('.headline a')?.getAttribute('href')).toBe('/lands/l1');

    const unlinked = change({
      entity: 'project',
      fields: [{ name: 'land_id', before: 'Plot 4', after: null }],
    });
    expect(component.phrase(unlinked)).toBe('unlinked from land record');
  });

  it('writes amounts with the project currency and names agreements and payers', () => {
    const fixture = render({ projectId: 'p1' });
    fixture.componentRef.setInput('currency', 'NGN');
    const created = change({
      action: 'create',
      created_at: '2026-12-09T15:20:00Z',
      fields: [
        { name: 'agreement_id', before: null, after: 'Block work' },
        { name: 'amount', before: null, after: 10_000_00 },
        { name: 'category_id', before: null, after: 'Structure and exterior' },
        { name: 'paid_by_id', before: null, after: 'Aunty Ngozi' },
        { name: 'spent_on', before: null, after: '2026-12-09' },
      ],
    });
    expect(fixture.componentInstance.details(created)).toEqual([
      '₦10,000 · Structure and exterior · Block work agreement · paid by Aunty Ngozi',
    ]);
  });

  it('names only Setout beside a feed entry, since the account is the only user', () => {
    const component = render({ projectId: 'p1' }).componentInstance;
    expect(component.feedWho(change())).toBe('');
    expect(component.feedWho(change({ user_name: null }))).toBe('Setout');
  });

  it('lists the values of a new record without its name or bookkeeping columns', () => {
    const component = render({ projectId: 'p1' }).componentInstance;
    const created = change({
      action: 'create',
      fields: [
        { name: 'description', before: null, after: 'Cement' },
        { name: 'amount', before: null, after: 10_000_00 },
        { name: 'category_id', before: null, after: 'Structure and exterior' },
        { name: 'notes', before: null, after: null },
        { name: 'id', before: null, after: 'e1' },
        { name: 'quantity', before: null, after: 3 },
      ],
    });
    expect(component.headline(created)).toBe('Expense added:');
    expect(component.details(created)).toEqual(['10,000 · Structure and exterior · Quantity: 3']);
  });

  it('summarises an import by its counts', () => {
    const component = render({ projectId: 'p1' }).componentInstance;
    const imported = change({
      entity: 'project',
      action: 'import',
      entity_name: 'Jacaranda Close',
      fields: [
        { name: 'category_count', before: null, after: 6 },
        { name: 'expense_count', before: null, after: 16 },
      ],
    });
    expect(component.headline(imported)).toBe('Spreadsheet imported');
    expect(component.subject(imported)).toBe('');
    expect(component.details(imported)).toEqual(['Categories: 6 · Expenses: 16']);
  });

  it('groups the feed by day, newest first', () => {
    const fixture = render({ projectId: 'p1' });
    const now = new Date();
    const earlier = new Date(now.getFullYear() - 1, 2, 9, 12, 0);
    list.set({
      rows: [
        change({ id: 'a', created_at: now.toISOString() }),
        change({ id: 'b', created_at: now.toISOString() }),
        change({ id: 'c', created_at: earlier.toISOString() }),
      ],
      total: 3,
      loading: false,
    });
    fixture.detectChanges();

    const days = fixture.componentInstance.days();
    expect(days.map((day) => day.label)).toEqual(['Today', `9 March ${earlier.getFullYear()}`]);
    expect(days[0].changes.map((row) => row.id)).toEqual(['a', 'b']);
  });

  it('filters the feed by record type', () => {
    const fixture = render({ projectId: 'p1' });
    list.set({
      rows: [
        change({ id: 'a', entity: 'expense' }),
        change({ id: 'b', entity: 'budget_item' }),
        change({ id: 'c', entity: 'delivery' }),
        change({ id: 'd', entity: 'project' }),
        change({ id: 'e', entity: 'attachment' }),
      ],
      total: 5,
      loading: false,
    });
    const component = fixture.componentInstance;
    const ids = () => component.shown().map((row) => row.id);

    expect(ids()).toEqual(['a', 'b', 'c', 'd', 'e']);
    component.kind.set('budget');
    expect(ids()).toEqual(['b']);
    component.kind.set('commitments');
    expect(ids()).toEqual(['c']);
    component.kind.set('project');
    expect(ids()).toEqual(['d', 'e']);
  });

  it('says when no loaded change matches the record type', () => {
    const fixture = render({ projectId: 'p1' });
    list.set({ rows: [change()], total: 1, loading: false });
    fixture.componentInstance.kind.set('budget');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No changes under Budget.',
    );
  });

  it('offers older changes while more remain', () => {
    const fixture = render({ projectId: 'p1' });
    list.set({ rows: [change()], total: 30, loading: false });
    fixture.detectChanges();

    const buttons = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).map((button) => button.textContent?.trim());
    expect(buttons).toContain('Show Older Changes');
  });

  it('reads a zoned created_at without appending another zone', () => {
    const component = render().componentInstance;
    const zoned = component.when(change({ created_at: '2026-11-22T12:00:00+00:00' }));
    expect(zoned).toBe(component.when(change({ created_at: '2026-11-22T12:00:00Z' })));
    expect(zoned).toContain('22 Nov 2026');
  });

  it('formats zoned, UTC and naive timestamp fields as the same instant', () => {
    const component = render().componentInstance;
    const stamp = (value: string) =>
      component.lines(change({ fields: [{ name: 'received_at', before: null, after: value }] }))[0]
        .after;
    const utc = stamp('2026-11-22T12:00:00Z');
    expect(stamp('2026-11-22T12:00:00+00:00')).toBe(utc);
    expect(stamp('2026-11-22T12:00:00')).toBe(utc);
    expect(utc).toContain('22 Nov 2026');
  });

  it('formats a date-only field value as a day, without a time', () => {
    const component = render().componentInstance;
    const line = component.lines(
      change({ fields: [{ name: 'spent_on', before: '2026-11-21', after: '2026-11-22' }] }),
    )[0];
    expect(line.before).toBe('21 Nov 2026');
    expect(line.after).toBe('22 Nov 2026');
  });

  it('renders an object field value as JSON text, not [object Object]', () => {
    const component = render().componentInstance;
    const line = component.lines(
      change({ fields: [{ name: 'boundary', before: null, after: { type: 'Polygon' } }] }),
    )[0];
    expect(line.after).toBe('{"type":"Polygon"}');
  });
});
