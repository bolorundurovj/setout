import { TestBed } from '@angular/core/testing';
import type { ItemRead } from '@setout/api-client';
import { ToastService } from '../toast.service';
import { ItemFormComponent } from './item-form.component';
import { ItemService } from './item.service';

function item(overrides: Partial<ItemRead> = {}): ItemRead {
  return {
    id: 'i1',
    name: 'Cement',
    unit: 'bag',
    notes: 'Dangote only',
    purchase_count: 0,
    prices: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

describe('ItemFormComponent', () => {
  let added: unknown[];
  let updated: { id: string; body: unknown }[];
  let result: ItemRead | null;
  let toasts: { message: string; type: string }[];

  function render(current: ItemRead | null = null) {
    added = [];
    updated = [];
    toasts = [];
    result = item({ id: 'i2' });

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ItemFormComponent],
      providers: [
        {
          provide: ItemService,
          useValue: {
            saving: () => false,
            error: () => null,
            add: async (body: unknown) => {
              added.push(body);
              return result;
            },
            update: async (id: string, body: unknown) => {
              updated.push({ id, body });
              return result;
            },
          },
        },
        {
          provide: ToastService,
          useValue: { show: (message: string, type = 'success') => toasts.push({ message, type }) },
        },
      ],
    });
    const fixture = TestBed.createComponent(ItemFormComponent);
    fixture.componentRef.setInput('item', current);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  it('adds an item with a unit and notes', async () => {
    const { component } = render();
    const saved: ItemRead[] = [];
    component.saved.subscribe((row) => saved.push(row));
    component.name.set('  Cement  ');
    component.unit.set(' bag ');
    component.notes.set(' Dangote only ');

    await component.save();

    expect(added[0]).toEqual({ name: 'Cement', unit: 'bag', notes: 'Dangote only' });
    expect(saved.map((row) => row.id)).toEqual(['i2']);
    expect(toasts[0].type).toBe('success');
  });

  it('sends no unit or notes when none are typed', async () => {
    const { component } = render();
    component.name.set('Cement');
    await component.save();
    expect(added[0]).toEqual({ name: 'Cement', unit: null, notes: null });
  });

  it('shows an inline error and saves nothing without a name', async () => {
    const { component, fixture } = render();
    component.name.set('   ');
    await component.save();
    fixture.detectChanges();

    expect(added.length).toBe(0);
    expect(component.nameError()).toBe('Enter a name.');
    const input = (fixture.nativeElement as HTMLElement).querySelector('input');
    expect(input?.getAttribute('aria-invalid')).toBe('true');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Enter a name.');
  });

  it('fills the form from the item and updates it', async () => {
    const { component } = render(item());
    expect(component.name()).toBe('Cement');
    expect(component.unit()).toBe('bag');
    expect(component.notes()).toBe('Dangote only');

    component.unit.set('tonne');
    await component.save();

    expect(updated[0]).toEqual({
      id: 'i1',
      body: { name: 'Cement', unit: 'tonne', notes: 'Dangote only' },
    });
  });

  it('shows an error and keeps the values when saving fails', async () => {
    const { component } = render();
    result = null;
    component.name.set('Cement');
    await component.save();
    expect(toasts[0].type).toBe('error');
    expect(component.name()).toBe('Cement');
  });
});
