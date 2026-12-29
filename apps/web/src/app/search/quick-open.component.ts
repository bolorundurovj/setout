import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Api, search, type SearchResults } from '@setout/api-client';
import { formatMoney } from '../budget/money';
import { NewExpenseService } from '../expenses/new-expense.service';
import { debounce } from '../ui/debounce';
import { IconComponent } from '../ui/icon.component';
import { hitDetail, hitRoute, hitSections, type HitEntry } from './hit-route';
import { ProjectNamesService } from './project-names.service';

interface Row {
  id: string;
  title: string;
  detail: string;
  figure: string;
  hint: string;
  run: () => void;
}

interface Section {
  label: string;
  rows: Row[];
}

@Component({
  selector: 'app-quick-open',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  templateUrl: './quick-open.component.html',
  styleUrl: './quick-open.component.scss',
})
export class QuickOpenComponent {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly newExpense = inject(NewExpenseService);
  private readonly projectNames = inject(ProjectNamesService);

  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  readonly query = signal('');
  readonly results = signal<SearchResults | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly active = signal(0);
  private sequence = 0;

  private readonly debounced = debounce<string>((term) => void this.run(term));

  readonly sections = computed<Section[]>(() => {
    const term = this.query().trim();
    const sections: Section[] = [];
    for (const section of hitSections(this.results()?.groups ?? [])) {
      sections.push({
        label: section.label,
        rows: section.entries.map((entry) => this.hitRow(entry, section.mixed)),
      });
    }
    const actions: Row[] = [
      {
        id: 'new-expense',
        title: 'New Expense',
        detail: '',
        figure: '',
        hint: 'N',
        run: () => this.finish(() => this.newExpense.open()),
      },
    ];
    if (term) {
      actions.push({
        id: 'all-results',
        title: `See All Results for “${term}”`,
        detail: '',
        figure: '',
        hint: 'Enter on this row',
        run: () =>
          this.finish(() => void this.router.navigate(['/search'], { queryParams: { q: term } })),
      });
    }
    sections.push({ label: 'Actions', rows: actions });
    return sections;
  });

  readonly rows = computed(() => this.sections().flatMap((section) => section.rows));

  constructor() {
    afterRenderEffect(() => {
      const dialog = this.dialog().nativeElement;
      if (!dialog.open) {
        dialog.showModal();
        this.field().nativeElement.focus();
      }
    });
    inject(DestroyRef).onDestroy(() => this.debounced.cancel());
  }

  onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.active.set(0);
    this.debounced.call(value);
  }

  onKey(event: KeyboardEvent): void {
    const count = this.rows().length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.active.update((index) => (index + 1) % count);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.active.update((index) => (index - 1 + count) % count);
    } else if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      this.rows()[this.active()]?.run();
    }
  }

  indexOf(row: Row): number {
    return this.rows().indexOf(row);
  }

  onCancel(event: Event): void {
    event.preventDefault();
    this.closed.emit();
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.closed.emit();
    }
  }

  private finish(action: () => void): void {
    this.closed.emit();
    action();
  }

  private hitRow(entry: HitEntry, mixed: boolean): Row {
    const { kind, hit } = entry;
    const figure =
      hit.amount !== null && hit.amount !== undefined && hit.currency_code
        ? formatMoney(hit.amount, hit.currency_code, hit.currency_exponent ?? 2)
        : '';
    return {
      id: `${kind}-${hit.id}`,
      title: hit.title,
      detail: hitDetail(entry, { mixed, projectName: this.projectNames.name(hit.project_id) }),
      figure,
      hint: '',
      run: () =>
        this.finish(() => {
          const route = hitRoute(kind, hit);
          void this.router.navigate(route.commands, { queryParams: route.queryParams });
        }),
    };
  }

  private async run(term: string): Promise<void> {
    const cleaned = term.trim();
    const sequence = ++this.sequence;
    if (!cleaned) {
      this.results.set(null);
      this.loading.set(false);
      this.failed.set(false);
      return;
    }
    this.loading.set(true);
    try {
      const results = await this.api.invoke(search, { q: cleaned });
      if (sequence !== this.sequence) return;
      this.results.set(results);
      this.failed.set(false);
      void this.projectNames.load(results);
    } catch {
      if (sequence !== this.sequence) return;
      this.failed.set(true);
    } finally {
      if (sequence === this.sequence) this.loading.set(false);
    }
  }
}
