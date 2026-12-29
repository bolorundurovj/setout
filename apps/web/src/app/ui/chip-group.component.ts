import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { OptionPickerComponent } from './option-picker.component';

export interface Chip {
  value: string;
  label: string;
  detail?: string | null;
}

// Above this count, chips render as an option picker instead of a wrapping row.
const CHIP_LIMIT = 8;

@Component({
  selector: 'app-chip-group',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OptionPickerComponent],
  template: `
    @if (usePicker()) {
      <app-option-picker
        [options]="chips()"
        [value]="value()"
        [label]="label()"
        [placeholder]="placeholder()"
        [selectedOption]="selectedOption()"
        [serverFilter]="serverFilter()"
        [total]="total()"
        [hasMore]="hasMore()"
        [loading]="loading()"
        (valueChange)="pick($event)"
        (searchChange)="onSearch($event)"
        (loadMore)="loadMore.emit()"
      />
    } @else {
      <div class="chips" role="group" [attr.aria-label]="label()">
        @for (chip of chips(); track chip.value) {
          <button
            type="button"
            class="chip"
            [class.selected]="chip.value === value()"
            [attr.aria-pressed]="chip.value === value()"
            (click)="pick(chip.value)"
          >
            <span class="chip-label">{{ chip.label }}</span>
            @if (chip.detail) {
              <span class="chip-detail">{{ chip.detail }}</span>
            }
          </button>
        }
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .chip {
        display: flex;
        flex-direction: column;
        gap: 2px;
        align-items: flex-start;
        padding: 9px 14px;
        min-height: 44px;
        justify-content: center;
        background: var(--field);
        border: 1.5px solid var(--rule);
        border-radius: 9px;
        cursor: pointer;
        text-align: left;

        &:hover {
          background: var(--hairline);
        }

        &:focus-visible {
          outline: none;
          box-shadow:
            0 0 0 2px var(--surface),
            0 0 0 4px var(--accent);
        }
      }

      .chip.selected {
        background: var(--accent);
        border-color: var(--accent);
      }

      .chip-label {
        font: 400 13px/1.2 var(--font-text);
        color: var(--ink);
      }

      .chip.selected .chip-label {
        font-weight: 500;
        color: var(--on-accent);
      }

      .chip-detail {
        font: 400 11px/1.2 var(--font-text);
        color: var(--ink-3);
      }

      .chip.selected .chip-detail {
        color: var(--on-accent);
        opacity: 0.85;
      }
    `,
  ],
})
export class ChipGroupComponent {
  readonly chips = input.required<Chip[]>();
  readonly value = input('');
  readonly label = input('');
  readonly placeholder = input('Select an option');
  readonly clearable = input(false);
  readonly selectedOption = input<Chip | null>(null);
  readonly serverFilter = input(false);
  readonly total = input<number | null>(null);
  readonly hasMore = input(false);
  readonly loading = input(false);

  readonly valueChange = output<string>();
  readonly searchChange = output<string>();
  readonly loadMore = output<void>();

  protected readonly chipLimit = CHIP_LIMIT;
  private readonly activeSearch = signal(false);

  protected readonly usePicker = computed(
    () =>
      this.chips().length > this.chipLimit ||
      this.hasMore() ||
      (this.total() !== null && (this.total() ?? 0) > this.chipLimit) ||
      this.activeSearch(),
  );

  onSearch(query: string): void {
    this.activeSearch.set(query.trim().length > 0);
    this.searchChange.emit(query);
  }

  pick(value: string): void {
    if (this.clearable() && value === this.value()) {
      this.valueChange.emit('');
      return;
    }
    this.valueChange.emit(value);
  }
}
