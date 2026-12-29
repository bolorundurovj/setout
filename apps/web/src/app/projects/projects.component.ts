import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { ProjectRead, ProjectStatus } from '@setout/api-client';
import { formatMoney, DEFAULT_CURRENCY } from '../budget/money';
import { NewExpenseService } from '../expenses/new-expense.service';
import { ButtonComponent } from '../ui/button.component';
import { budgetBar } from '../ui/budget-bar';
import { IconComponent } from '../ui/icon.component';
import { OptionPickerComponent, type Option } from '../ui/option-picker.component';
import { InfiniteScrollDirective } from '../ui/infinite-scroll.directive';
import { SCROLL_PAGE_SIZE } from '../ui/paging';
import { ToggleComponent } from '../ui/toggle.component';
import { TopbarComponent } from '../ui/topbar.component';
import { ToastService } from '../toast.service';
import { LandService } from '../lands/land.service';
import { locationLabel } from '../lands/land-labels';
import { ProjectService } from './project.service';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { CountPipe } from '../ui/count.pipe';
import { AuthService } from '../auth/auth.service';

const STATUS_LINES: Record<ProjectStatus, string> = {
  active: 'Active.',
  on_hold: 'On hold.',
  completed: 'Completed.',
  closed: 'Closed. It can be archived.',
};

export const STATUS_NAMES: Record<ProjectStatus, string> = {
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
  closed: 'Closed',
};

const STATUS_TONES: Record<ProjectStatus, string> = {
  active: 'ok',
  on_hold: 'warn',
  completed: 'info',
  closed: '',
};

const STATUSES: ProjectStatus[] = ['active', 'on_hold', 'completed', 'closed'];

function isStatus(value: string): value is ProjectStatus {
  return (STATUSES as string[]).includes(value);
}

@Component({
  selector: 'app-projects',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CountPipe,
    DeleteConfirmDirective,
    FormsModule,
    ButtonComponent,
    IconComponent,
    InfiniteScrollDirective,
    OptionPickerComponent,
    RouterLink,
    ToggleComponent,
    TopbarComponent,
  ],
  templateUrl: './projects.component.html',
  styleUrl: './projects.component.scss',
})
export class ProjectsComponent {
  readonly projects = inject(ProjectService);
  readonly lands = inject(LandService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly newExpenses = inject(NewExpenseService);

  readonly notSet = '—';

  readonly status = input('');
  readonly filter = computed<ProjectStatus | ''>(() => {
    const value = this.status() ?? '';
    return isStatus(value) ? value : '';
  });

  readonly filters = computed(() => {
    const summary = this.projects.summary();
    return [
      { value: '' as const, label: 'All', count: summary?.total ?? null },
      ...STATUSES.map((value) => ({
        value,
        label: STATUS_NAMES[value],
        count: summary ? summary[value] : null,
      })),
    ];
  });

  readonly filterName = computed(() => {
    const filter = this.filter();
    return filter ? STATUS_NAMES[filter] : '';
  });

  readonly summaryFigure = computed(() => {
    const codes = this.projects.summary()?.currency_codes ?? [];
    return codes.length > 1 ? `${codes.length} currencies` : '';
  });

  readonly pageSize = SCROLL_PAGE_SIZE;

  readonly pending = signal<{ id: string; action: 'close' | 'archive' | 'delete' } | null>(null);
  readonly deleteConfirmationText = signal('');

  readonly add = input('');
  readonly showForm = signal(false);
  readonly includeArchived = signal(false);
  readonly name = signal('');
  private readonly auth = inject(AuthService);
  readonly currencyCode = signal(this.auth.user()?.base_currency ?? DEFAULT_CURRENCY);
  readonly notes = signal('');
  readonly landId = signal('');

  readonly landOptions = computed<Option[]>(() => [
    { value: '', label: 'No land record' },
    ...this.lands
      .choices()
      .map((land) => ({ value: land.id, label: land.name, detail: locationLabel(land) })),
  ]);

  constructor() {
    effect(() => {
      const filter = this.filter();
      untracked(() => {
        this.pending.set(null);
        void this.projects.load(this.includeArchived(), filter || null);
      });
    });
    void this.projects.loadCurrencies();
    void this.lands.loadChoices();
    effect(() => {
      if (this.add()) {
        this.showForm.set(true);
      }
    });
  }

  async loadMore(): Promise<void> {
    await this.projects.loadMore();
  }

  open(id: string): void {
    void this.router.navigate(['/projects', id]);
  }

  selectFilter(value: ProjectStatus | ''): void {
    void this.router.navigate([], {
      queryParams: { status: value || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  addExpense(id: string): void {
    this.newExpenses.open(id);
  }

  setBudget(id: string): void {
    void this.router.navigate(['/projects', id, 'budget']);
  }

  statusName(project: ProjectRead): string {
    return project.archived_at ? 'Archived' : STATUS_NAMES[project.status];
  }

  statusTone(project: ProjectRead): string {
    return project.archived_at ? '' : STATUS_TONES[project.status];
  }

  placeLine(project: ProjectRead): string {
    return `${project.currency_code} · ${project.land_name ?? 'no land record'}`;
  }

  isNearBudget(project: ProjectRead): boolean {
    return (
      project.budgeted_amount > 0 &&
      !this.isOverBudget(project) &&
      project.spent_amount >= project.budgeted_amount * 0.9
    );
  }

  importWorkbook(): void {
    void this.router.navigate(['/import']);
  }

  budgetedLabel(project: ProjectRead): string {
    if (!project.budgeted_amount) {
      return 'Not set';
    }
    return formatMoney(project.budgeted_amount, project.currency_code, project.currency_exponent);
  }

  initials(name: string): string {
    return name
      .split(/[\s,]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join('');
  }

  statusLine(project: ProjectRead): string {
    if (project.archived_at) {
      return 'Archived. It can be restored.';
    }
    if (project.status === 'active' && !project.budgeted_amount) {
      return 'Active. No budget set yet.';
    }
    return STATUS_LINES[project.status];
  }

  isValid(): boolean {
    return this.name().trim().length > 0 && this.currencyCode().length === 3;
  }

  openForm(): void {
    this.showForm.set(true);
  }

  cancel(): void {
    this.showForm.set(false);
    this.name.set('');
    this.notes.set('');
    this.landId.set('');
  }

  async save(): Promise<void> {
    if (!this.isValid()) {
      return;
    }
    const created = await this.projects.create({
      name: this.name().trim(),
      currency_code: this.currencyCode(),
      land_id: this.landId() || null,
      notes: this.notes().trim() || null,
    });
    if (created) {
      this.cancel();
      this.toast.show(`${created.name} created.`);
    }
  }

  async setIncludeArchived(value: boolean): Promise<void> {
    this.pending.set(null);
    this.includeArchived.set(value);
    await this.projects.load(value, this.filter() || null);
  }

  spentLabel(project: ProjectRead): string {
    return formatMoney(project.spent_amount, project.currency_code, project.currency_exponent);
  }

  isOverBudget(project: ProjectRead): boolean {
    return project.budgeted_amount > 0 && project.spent_amount > project.budgeted_amount;
  }

  varianceLabel(project: ProjectRead): string {
    return this.isOverBudget(project) ? 'Over Budget' : 'Remaining';
  }

  variance(project: ProjectRead): string {
    if (!project.budgeted_amount) {
      return this.notSet;
    }
    const difference = Math.abs(project.budgeted_amount - project.spent_amount);
    return formatMoney(difference, project.currency_code, project.currency_exponent);
  }

  usedPercent(project: ProjectRead): number {
    return budgetBar(project.budgeted_amount, project.spent_amount).fill;
  }

  overBudgetPercent(project: ProjectRead): number {
    return budgetBar(project.budgeted_amount, project.spent_amount).over;
  }

  requestConfirmation(id: string, action: 'close' | 'archive' | 'delete'): void {
    this.pending.set({ id, action });
    this.deleteConfirmationText.set('');
  }

  cancelPending(): void {
    this.pending.set(null);
    this.deleteConfirmationText.set('');
  }

  isPending(id: string, action: 'close' | 'archive' | 'delete'): boolean {
    const pending = this.pending();
    return pending?.id === id && pending.action === action;
  }

  canConfirmDelete(): boolean {
    return isDeleteConfirmed(this.deleteConfirmationText());
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  async deletePermanently(id: string): Promise<void> {
    if (!this.canConfirmDelete()) {
      return;
    }
    await this.projects.delete(id);
    this.pending.set(null);
    this.deleteConfirmationText.set('');
    this.toast.show('Project permanently deleted.');
  }

  async close(id: string): Promise<void> {
    if (!(await this.projects.update(id, { status: 'closed' }))) {
      this.toast.show(this.projects.error() ?? 'Could not update the project.', 'error');
      return;
    }
    this.pending.set(null);
    this.toast.show('Project closed. It can be reopened or archived.');
  }

  async reopen(id: string): Promise<void> {
    if (!(await this.projects.update(id, { status: 'active' }))) {
      this.toast.show(this.projects.error() ?? 'Could not update the project.', 'error');
      return;
    }
    this.toast.show('Project reopened.');
  }

  async archive(id: string): Promise<void> {
    await this.projects.archive(id);
    this.pending.set(null);
    this.toast.show('Project archived. Show archived to restore it.');
  }

  async restore(id: string): Promise<void> {
    await this.projects.restore(id);
    this.toast.show('Project restored.');
  }
}
