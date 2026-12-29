import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Hit, SearchKind } from '@setout/api-client';
import { formatMoney } from '../budget/money';
import { debounce } from '../ui/debounce';
import { IconComponent } from '../ui/icon.component';
import { TopbarComponent } from '../ui/topbar.component';
import {
  GROUP_LABELS,
  hitDetail,
  hitRoute,
  hitSections,
  sortGroups,
  type HitEntry,
  type HitRoute,
  type HitSection,
} from './hit-route';
import { ProjectNamesService } from './project-names.service';
import { SearchService } from './search.service';

export type KindFilter = SearchKind | 'all';

@Component({
  selector: 'app-search',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, RouterLink, TopbarComponent],
  templateUrl: './search.component.html',
  styleUrl: './search.component.scss',
})
export class SearchComponent {
  readonly q = input('');

  readonly search = inject(SearchService);
  private readonly router = inject(Router);
  private readonly projectNames = inject(ProjectNamesService);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  readonly term = linkedSignal(() => this.q());
  readonly kind = signal<KindFilter>('all');

  readonly summary = computed(() => {
    const results = this.search.results();
    if (!results) {
      return '';
    }
    const noun = results.total === 1 ? 'result' : 'results';
    return `${results.total} ${noun} for “${results.query}”`;
  });

  readonly empty = computed(
    () =>
      this.search.status() === 'ready' &&
      this.q().trim().length > 0 &&
      this.search.results()?.total === 0,
  );

  readonly groups = computed(() => sortGroups(this.search.results()?.groups ?? []));

  // Falls back to All when a new search has no hits of the chosen kind.
  readonly activeKind = computed<KindFilter>(() => {
    const kind = this.kind();
    return this.groups().some((group) => group.kind === kind) ? kind : 'all';
  });

  readonly visibleGroups = computed(() => {
    const kind = this.activeKind();
    const groups = this.groups();
    return kind === 'all' ? groups : groups.filter((group) => group.kind === kind);
  });

  readonly sections = computed(() => hitSections(this.visibleGroups()));

  private initialized = false;
  private readonly debouncedSearch = debounce<string>((term) => {
    void this.search.search(term);
    if (term !== this.q()) {
      void this.router.navigate([], {
        queryParams: { q: term || null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  });

  constructor() {
    effect(() => {
      const term = this.term();
      if (!this.initialized) {
        this.initialized = true;
        void this.search.search(term);
        return;
      }
      this.debouncedSearch.call(term);
    });
    effect(() => void this.projectNames.load(this.search.results()));
    afterNextRender(() => this.field()?.nativeElement.focus());
    inject(DestroyRef).onDestroy(() => this.debouncedSearch.cancel());
  }

  onInput(event: Event): void {
    this.term.set((event.target as HTMLInputElement).value);
  }

  label(kind: SearchKind): string {
    return GROUP_LABELS[kind] ?? kind;
  }

  count(section: Pick<HitSection, 'total' | 'shown'>): string {
    if (section.total > section.shown) {
      return `Showing ${section.shown} of ${section.total}`;
    }
    return `${section.total}`;
  }

  money(hit: Hit): string {
    if (hit.amount === null || hit.amount === undefined || !hit.currency_code) {
      return '';
    }
    return formatMoney(hit.amount, hit.currency_code, hit.currency_exponent ?? 2);
  }

  detail(entry: HitEntry, mixed = false): string {
    return hitDetail(entry, {
      mixed,
      vendor: true,
      projectName: this.projectNames.name(entry.hit.project_id),
    });
  }

  route(entry: HitEntry): HitRoute {
    return hitRoute(entry.kind, entry.hit);
  }
}
