import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Api } from '@setout/api-client';
import type { ProjectRead, CategoryRead } from '@setout/api-client';
import { BudgetService } from '../budget/budget.service';
import { ToastService } from '../toast.service';
import { ProjectExportService } from './project-export.service';
import { ProjectSettingsComponent } from './project-settings.component';
import { ProjectService } from './project.service';

const project: ProjectRead = {
  id: 'p1',
  name: 'Jacaranda Close, Ewuru',
  currency_code: 'NGN',
  currency_exponent: 2,
  status: 'active',
  land_id: null,
  land_name: null,
  notes: 'A three bedroom build, part way up.',
  budgeted_amount: 0,
  spent_amount: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  archived_at: null,
};

function category(overrides: Partial<CategoryRead> = {}): CategoryRead {
  return {
    id: 's1',
    project_id: 'p1',
    code: null,
    name: 'Concrete foundation',
    parent_id: null,
    sort_order: 0,
    is_group: false,
    budgeted_amount: 0,
    own_budgeted_amount: 0,
    spent_amount: 0,
    own_spent_amount: 0,
    expense_count: 0,
    own_expense_count: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  };
}

describe('ProjectSettingsComponent', () => {
  let navigations: unknown[][];
  let saved: unknown[];
  let renamed: unknown[];
  let archived: string[];
  let restored: string[];
  let toasts: { message: string; type?: string; run?: () => void }[];
  let changes: number;
  let saveResult: ProjectRead | null;
  let projectCalls: string[];
  let categoryResult: boolean;

  function render(
    categories: CategoryRead[] = [],
    budgetError: string | null = null,
    current: ProjectRead = project,
  ) {
    navigations = [];
    saved = [];
    renamed = [];
    archived = [];
    restored = [];
    toasts = [];
    changes = 0;
    saveResult = project;
    categoryResult = true;
    projectCalls = [];

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ProjectSettingsComponent],
      providers: [
        provideRouter([]),
        { provide: Api, useValue: { rootUrl: '' } },
        {
          provide: ProjectService,
          useValue: {
            error: () => 'Could not save the project.',
            update: async (id: string, body: unknown) => {
              saved.push({ id, body });
              return saveResult;
            },
            currencies: () => [{ code: 'NGN', name: 'Nigerian Naira', exponent: 2 }],
            loadCurrencies: async () => undefined,
            archive: async (id: string) => void projectCalls.push(`archive ${id}`),
            restore: async (id: string) => void projectCalls.push(`restore ${id}`),
            delete: async (id: string) => void projectCalls.push(`delete ${id}`),
          },
        },
        {
          provide: BudgetService,
          useValue: {
            categories: () => categories,
            status: () => 'ready',
            error: () => budgetError,
            load: async () => undefined,
            renameCategory: async (_p: string, id: string, name: string) => {
              renamed.push({ id, name });
              return categoryResult;
            },
            archiveCategory: async (_p: string, id: string) => {
              archived.push(id);
              return categoryResult;
            },
            restoreCategory: async (_p: string, id: string) => {
              restored.push(id);
              return categoryResult;
            },
            deleteCategory: async () => categoryResult,
          },
        },
        {
          provide: ToastService,
          useValue: {
            show: (message: string, type?: string, options?: { action?: { run: () => void } }) =>
              void toasts.push({ message, type, run: options?.action?.run }),
          },
        },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockImplementation(async (...args) => {
      navigations.push(args);
      return true;
    });
    const fixture = TestBed.createComponent(ProjectSettingsComponent);
    fixture.componentRef.setInput('project', current);
    fixture.componentInstance.changed.subscribe(() => (changes += 1));
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  async function ready(
    categories: CategoryRead[] = [],
    budgetError: string | null = null,
    current: ProjectRead = project,
  ) {
    const component = render(categories, budgetError, current);
    await Promise.resolve();
    return component;
  }

  it('names the currency and links the sample workbook', async () => {
    const component = await ready();
    expect(component.currencyName()).toBe('NGN · Nigerian Naira');
    expect(component.sampleUrl()).toContain('kind=example');
  });

  it('opens the import page with this project selected', async () => {
    (await ready()).importWorkbook();
    expect(navigations[0][0]).toEqual(['/import']);
    expect(navigations[0][1]).toEqual({ queryParams: { project: 'p1' } });
  });

  it('initialises the fields from the project', async () => {
    const component = await ready();
    expect(component.name()).toBe('Jacaranda Close, Ewuru');
    expect(component.status()).toBe('active');
    expect(component.notes()).toBe('A three bedroom build, part way up.');
    expect(component.dirty()).toBe(false);
    expect(component.canSave()).toBe(false);
  });

  it('does not allow saving until a field changes', async () => {
    const component = await ready();
    component.name.set('Jacaranda Close');
    expect(component.dirty()).toBe(true);
    expect(component.canSave()).toBe(true);
  });

  it('does not allow saving a project with no name', async () => {
    const component = await ready();
    component.name.set('   ');
    expect(component.canSave()).toBe(false);
  });

  it('sends the trimmed name, status and notes', async () => {
    const component = await ready();
    component.name.set('  Jacaranda Close  ');
    component.status.set('completed');
    component.notes.set('  Roof on  ');

    await component.save();

    expect(saved).toEqual([
      {
        id: 'p1',
        body: { name: 'Jacaranda Close', status: 'completed', land_id: null, notes: 'Roof on' },
      },
    ]);
    expect(changes).toBe(1);
    expect(toasts[0].message).toBe('Project saved.');
  });

  it('sends null for notes when they are cleared', async () => {
    const component = await ready();
    component.notes.set('');

    await component.save();

    expect((saved[0] as { body: { notes: string | null } }).body.notes).toBeNull();
  });

  it('shows the error and does not emit when the save fails', async () => {
    const component = await ready();
    saveResult = null;
    component.name.set('Something else');

    await component.save();

    expect(changes).toBe(0);
    expect(toasts[0]).toEqual(
      expect.objectContaining({ message: 'Could not save the project.', type: 'error' }),
    );
  });

  it('derives the currency format from the money formatter', async () => {
    const component = await ready();
    expect(component.currencyFormat().decimals).toBe('2');
    expect(component.currencyFormat().position).toBe('before');
    expect(component.currencyFormat().separators).toBe(',   .');
  });

  it('downloads each export from the Export card', async () => {
    const component = await ready();
    const download = vi
      .spyOn(TestBed.inject(ProjectExportService), 'download')
      .mockResolvedValue(undefined);
    component.download('workbook');
    component.download('report');
    expect(download.mock.calls).toEqual([
      ['p1', 'workbook'],
      ['p1', 'report'],
    ]);
    expect(component.exportOptions.map((option) => option.label)).toEqual([
      'Workbook',
      'Budget',
      'Expenses',
      'Project Report',
    ]);
  });

  it('counts the expenses in each category', async () => {
    const component = await ready();
    expect(component.countLabel(category({ expense_count: 0 }))).toBe('no expenses');
    expect(component.countLabel(category({ expense_count: 1 }))).toBe('1 expense');
    expect(component.countLabel(category({ expense_count: 4 }))).toBe('4 expenses');
  });

  it('allows archive only for a category with no expenses', async () => {
    const component = await ready();
    expect(component.canArchive(category({ expense_count: 0 }))).toBe(true);
    expect(component.canArchive(category({ expense_count: 1 }))).toBe(false);
  });

  it('explains instead of archiving a category that has expenses', async () => {
    const component = await ready();
    await component.archive(category({ name: 'Interior work', expense_count: 2 }));

    expect(archived).toEqual([]);
    expect(toasts[0]).toEqual(
      expect.objectContaining({
        message: 'Interior work has 2 expenses, so it can only be renamed.',
        type: 'info',
      }),
    );
  });

  it('renames a category and closes the rename field', async () => {
    const component = await ready([category({ id: 'a', name: 'Interior work' })]);
    component.startRename(category({ id: 'a', name: 'Interior work' }));
    expect(component.newName()).toBe('Interior work');

    component.newName.set('Inside work');
    await component.rename(category({ id: 'a', name: 'Interior work' }));

    expect(renamed).toEqual([{ id: 'a', name: 'Inside work' }]);
    expect(component.renaming()).toBeNull();
  });

  it('skips the request when the name is unchanged', async () => {
    const component = await ready();
    component.startRename(category({ name: 'Interior work' }));
    await component.rename(category({ name: 'Interior work' }));

    expect(renamed).toEqual([]);
    expect(component.renaming()).toBeNull();
  });

  it('shows the API error when the rename fails', async () => {
    const component = await ready([], 'A category with that name already exists');
    categoryResult = false;
    component.newName.set('Interior work');

    await component.rename(category({ name: 'Concrete foundation' }));

    expect(toasts[0]).toEqual(
      expect.objectContaining({
        message: 'A category with that name already exists',
        type: 'error',
      }),
    );
  });

  it('archives a category straight away with an Undo that restores it', async () => {
    const component = await ready();
    component.startRename(category({ id: 'a' }));

    await component.archive(category({ id: 'a', name: 'Landscaping' }));

    expect(archived).toEqual(['a']);
    expect(component.renaming()).toBeNull();
    expect(toasts[0].message).toBe('Landscaping archived.');
    toasts[0].run?.();
    await Promise.resolve();
    expect(restored).toEqual(['a']);
  });

  it('shows why a category with expenses cannot be archived', async () => {
    const component = await ready([], 'A category with expenses cannot be archived, only renamed');
    categoryResult = false;

    await component.archive(category({ name: 'Interior work' }));

    expect(toasts[0]).toEqual(
      expect.objectContaining({
        message: 'A category with expenses cannot be archived, only renamed',
        type: 'error',
      }),
    );
  });

  it('does not reload categories a second time when restoring', async () => {
    const component = await ready();
    const loadSpy = vi.spyOn(component.budget, 'load');

    await component.restore(category({ id: 'a', name: 'Landscaping' }));

    expect(loadSpy).not.toHaveBeenCalled();
  });

  it('saves a new status straight away', async () => {
    const component = await ready();
    await component.saveStatus('on_hold');

    expect(saved).toEqual([{ id: 'p1', body: { status: 'on_hold' } }]);
    expect(changes).toBe(1);
    expect(toasts[0].message).toBe('Status set to On Hold.');
  });

  it('puts the status back when saving it fails', async () => {
    const component = await ready();
    saveResult = null;
    await component.saveStatus('completed');

    expect(component.status()).toBe('active');
    expect(changes).toBe(0);
    expect(toasts[0].type).toBe('error');
  });

  it('reopens a closed project as active', async () => {
    const component = await ready([], null, { ...project, status: 'closed' });
    await component.reopen();
    expect(saved).toEqual([{ id: 'p1', body: { status: 'active' } }]);
    expect(toasts[0].message).toBe('Project reopened.');
  });

  it('archives a closed project with an Undo that restores it', async () => {
    const component = await ready([], null, { ...project, status: 'closed' });
    await component.archiveProject();

    expect(projectCalls).toEqual(['archive p1']);
    expect(component.projectAction()).toBeNull();
    expect(changes).toBe(1);
    toasts[0].run?.();
    await Promise.resolve();
    expect(projectCalls).toEqual(['archive p1', 'restore p1']);
  });

  it('does not allow edits to an archived project', async () => {
    const component = await ready([], null, { ...project, archived_at: '2026-08-16T00:00:00Z' });
    component.name.set('Something else');
    expect(component.archived()).toBe(true);
    expect(component.canSave()).toBe(false);
  });

  it('deletes an archived project only after DELETE is typed, then opens Projects', async () => {
    const component = await ready([], null, { ...project, archived_at: '2026-08-16T00:00:00Z' });
    component.requestProjectAction('delete');
    await component.deleteProject();
    expect(projectCalls).toEqual([]);

    component.projectDeleteText.set('delete');
    await component.deleteProject();

    expect(projectCalls).toEqual(['delete p1']);
    expect(navigations.at(-1)?.[0]).toEqual(['/projects']);
    expect(toasts.at(-1)?.message).toBe('Project permanently deleted.');
  });
});
