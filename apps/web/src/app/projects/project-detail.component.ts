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
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import type { ExpenseSort, ProjectRead } from '@setout/api-client';
import { AgreementService } from '../agreements/agreement.service';
import { ChangeHistoryComponent } from '../changes/change-history.component';
import { CommitmentsComponent } from '../commitments/commitments.component';
import { ProjectSummaryComponent } from '../dashboard/project-summary.component';
import { ProjectDashboardComponent } from '../dashboard/project-dashboard.component';
import { BudgetComponent } from '../budget/budget.component';
import { DeliveryService } from '../deliveries/delivery.service';
import { ExpensesComponent } from '../expenses/expenses.component';
import { ExpenseService, type ExpenseFilters } from '../expenses/expense.service';
import { NewExpenseService } from '../expenses/new-expense.service';
import { IconComponent } from '../ui/icon.component';
import { focusTab, tabKeyTarget } from '../ui/tabs.component';
import { ExportMenuComponent } from './export-menu.component';
import { ProjectCountsService, type ProjectCounts } from './project-counts.service';
import { ProjectService } from './project.service';
import { ProjectSettingsComponent } from './project-settings.component';

interface Tab {
  key: string;
  name: string;
  heading?: string;
}

/** Waits for a burst of reloads to settle before counting again. */
const COUNT_DELAY_MS = 300;

const STATUS_LABELS: Record<string, string> = {
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
  closed: 'Closed',
};

// Tab keys used in older links, mapped to the tab that now holds their content.
// Remove in the next major version.
const LEGACY_TABS: Record<string, string> = {
  expense: 'expenses',
  table: 'overview',
  psettings: 'settings',
  dashboard: 'overview',
  compare: 'overview',
  months: 'expenses',
  agreements: 'commitments',
  deliveries: 'commitments',
  changes: 'activity',
};

@Component({
  selector: 'app-project-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    CommitmentsComponent,
    ProjectSummaryComponent,
    ChangeHistoryComponent,
    ProjectDashboardComponent,
    ExpensesComponent,
    BudgetComponent,
    ExportMenuComponent,
    IconComponent,
    ProjectSettingsComponent,
  ],
  templateUrl: './project-detail.component.html',
  styleUrl: './project-detail.component.scss',
})
export class ProjectDetailComponent {
  readonly projects = inject(ProjectService);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly newExpenses = inject(NewExpenseService);
  private readonly countsService = inject(ProjectCountsService);
  private readonly expenses = inject(ExpenseService);
  private readonly agreements = inject(AgreementService);
  private readonly deliveries = inject(DeliveryService);

  readonly id = input.required<string>();
  readonly tab = input('');
  readonly category = input('');
  readonly expense = input('');
  readonly q = input('');
  readonly vendor = input('');
  readonly person = input('');
  readonly item = input('');
  readonly from = input('');
  readonly to = input('');
  readonly sort = input('');
  readonly uncategorised = input('');

  readonly expenseFilters = computed<ExpenseFilters>(() => ({
    search: this.q(),
    vendorId: this.vendor(),
    paidById: this.person(),
    itemId: this.item(),
    from: this.from(),
    to: this.to(),
    sort: (this.sort() as ExpenseSort) || 'recent',
    categoryId: this.category(),
    uncategorisedOnly: this.uncategorised() === '1',
  }));

  readonly project = signal<ProjectRead | null>(null);
  private loadSequence = 0;
  readonly activeTab = signal('overview');
  readonly counts = signal<ProjectCounts>({ expenses: null, commitments: null });
  private countSequence = 0;

  readonly tabs: Tab[] = [
    { key: 'overview', name: 'Overview' },
    { key: 'expenses', name: 'Expenses' },
    { key: 'budget', name: 'Budget' },
    { key: 'commitments', name: 'Commitments' },
    { key: 'activity', name: 'Activity' },
    { key: 'settings', name: 'Settings', heading: 'Project Settings' },
  ];

  readonly activeTabName = computed(
    () => this.tabs.find((tab) => tab.key === this.activeTab())?.name ?? 'Overview',
  );

  readonly activeHeading = computed(() => {
    const tab = this.tabs.find((entry) => entry.key === this.activeTab());
    return tab?.heading ?? tab?.name ?? 'Overview';
  });

  constructor() {
    effect(() => {
      const requested = LEGACY_TABS[this.tab()] ?? this.tab();
      const known = this.tabs.some((tab) => tab.key === requested);
      this.activeTab.set(known ? requested : 'overview');
    });
    effect(() => {
      const project = this.project();
      if (project) {
        this.title.setTitle(`${project.name} · ${this.activeTabName()} · Setout`);
      }
    });
    effect(() => {
      const id = this.id();
      this.project.set(null);
      this.counts.set({ expenses: null, commitments: null });
      untracked(() => void this.load(id));
    });
    // The services reload after every save, archive or import, so the counts follow them.
    effect((onCleanup) => {
      const id = this.id();
      this.expenses.summary();
      this.agreements.agreementTotal();
      this.agreements.balancesTotal();
      this.deliveries.outstanding(id);
      const timer = setTimeout(() => void this.loadCounts(id), COUNT_DELAY_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  async loadCounts(id = this.id()): Promise<void> {
    const sequence = ++this.countSequence;
    const counts = await this.countsService.load(id);
    if (sequence === this.countSequence && id === this.id()) {
      this.counts.set(counts);
    }
  }

  tabCount(key: string): number | null {
    const counts = this.counts();
    const count =
      key === 'expenses' ? counts.expenses : key === 'commitments' ? counts.commitments : null;
    return count ? count : null;
  }

  async load(id = this.id()): Promise<void> {
    const sequence = ++this.loadSequence;
    const project = await this.projects.get(id);
    if (sequence === this.loadSequence && id === this.id()) {
      this.project.set(project);
    }
  }

  initials(name: string): string {
    return name
      .split(/[\s,]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join('');
  }

  newExpense(): void {
    this.newExpenses.open(this.id());
  }

  statusLabel(status: string): string {
    return STATUS_LABELS[status] ?? status;
  }

  selectTab(key: string): void {
    this.activeTab.set(key);
    void this.router.navigate(['/projects', this.id(), key]);
  }

  onTabKey(event: KeyboardEvent, index: number): void {
    const to = tabKeyTarget(event.key, index, this.tabs.length);
    if (to < 0) {
      return;
    }
    event.preventDefault();
    this.selectTab(this.tabs[to].key);
    focusTab(event, to);
  }
}
