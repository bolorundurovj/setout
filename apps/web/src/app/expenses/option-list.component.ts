import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { Chip } from '../ui/chip-group.component';
import { debounce } from '../ui/debounce';

// Above this count the list gets a filter field.
const FILTER_AT = 8;

/** A short list of choices for a filter menu, with a filter field for long lists. */
@Component({
  selector: 'app-option-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (filterable()) {
      <input
        class="in filter"
        type="search"
        autocomplete="off"
        [placeholder]="'Find ' + label().toLowerCase()"
        [attr.aria-label]="'Find ' + label().toLowerCase()"
        [value]="query()"
        (input)="onQuery($event)"
      />
    }
    <div class="options" role="group" [attr.aria-label]="label()">
      @for (option of shown(); track option.value) {
        <button
          type="button"
          class="option"
          [attr.aria-pressed]="option.value === value()"
          (click)="picked.emit(option.value)"
        >
          <span class="option-label">{{ option.label }}</span>
          @if (option.detail) {
            <span class="option-detail">{{ option.detail }}</span>
          }
        </button>
      } @empty {
        <p class="empty t-small">{{ loading() ? 'Searching…' : 'No matches.' }}</p>
      }
    </div>
    @if (hasMore()) {
      <button type="button" class="link more" [disabled]="loading()" (click)="loadMore.emit()">
        {{ loading() ? 'Loading…' : 'Load More' }}
      </button>
    }
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .filter {
        height: 36px;
        font-size: 14px;
      }

      .options {
        display: flex;
        flex-direction: column;
        max-height: 280px;
        overflow-y: auto;
      }

      .option {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 2px;
        min-height: 38px;
        padding: 8px 10px;
        text-align: left;
        background: none;
        border: 0;
        border-radius: 8px;
        cursor: pointer;
        color: var(--ink);
        font: 400 14px/1.3 var(--font-text);

        &:hover {
          background: var(--hover);
        }

        &[aria-pressed='true'] {
          background: var(--accent-soft);
          color: var(--accent-strong);
          font-weight: 500;
        }
      }

      .option-detail {
        font-size: 12px;
        color: var(--ink-3);
      }

      .empty {
        margin: 8px 10px;
        color: var(--ink-3);
      }

      .more {
        align-self: flex-start;
        padding: 6px 10px;
        font-size: 13px;
      }
    `,
  ],
})
export class OptionListComponent {
  readonly options = input.required<Chip[]>();
  readonly value = input('');
  readonly label = input('');
  readonly serverFilter = input(false);
  readonly hasMore = input(false);
  readonly loading = input(false);

  readonly picked = output<string>();
  readonly searchChange = output<string>();
  readonly loadMore = output<void>();

  readonly query = signal('');
  private readonly debouncedSearch = debounce<string>((text) => this.searchChange.emit(text));

  readonly filterable = computed(
    () => this.serverFilter() || this.hasMore() || this.options().length > FILTER_AT,
  );

  readonly shown = computed(() => {
    const options = this.options();
    const query = this.query().trim().toLowerCase();
    if (!query || this.serverFilter()) return options;
    return options.filter((option) =>
      `${option.label} ${option.detail ?? ''}`.toLowerCase().includes(query),
    );
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.debouncedSearch.cancel());
  }

  onQuery(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.query.set(text);
    if (this.serverFilter()) this.debouncedSearch.call(text.trim());
  }
}
