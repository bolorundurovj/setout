import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
} from '@angular/core';

export interface Segment {
  value: string;
  label: string;
}

// Single-choice segmented control with radio semantics and arrow-key movement.
@Component({
  selector: 'app-segmented',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="track" role="radiogroup" [attr.aria-label]="label()">
      @for (option of options(); track option.value; let i = $index) {
        <button
          type="button"
          role="radio"
          class="segment"
          [attr.aria-checked]="option.value === value()"
          [attr.tabindex]="i === focusIndex() ? 0 : -1"
          [disabled]="disabled()"
          (click)="choose(option.value)"
          (keydown)="onKey($event, i)"
        >
          {{ option.label }}
        </button>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
      }

      .track {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        padding: 4px;
        border-radius: var(--radius-control);
        background: var(--canvas);
      }

      .segment {
        height: 36px;
        padding: 0 12px;
        border: 0;
        border-radius: 99px;
        background: none;
        font: 500 13px/1 var(--font-text);
        color: var(--ink-2);
        cursor: pointer;
        white-space: nowrap;

        &:hover:not([aria-checked='true']) {
          color: var(--ink);
        }

        &[aria-checked='true'] {
          background: var(--surface);
          color: var(--ink);
          box-shadow: 0 1px 3px rgb(23 24 28 / 12%);
        }

        &:disabled {
          cursor: progress;
        }
      }
    `,
  ],
})
export class SegmentedComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly options = input.required<Segment[]>();
  readonly value = input('');
  readonly label = input('');
  readonly disabled = input(false);

  readonly valueChange = output<string>();

  protected readonly focusIndex = computed(() =>
    Math.max(
      0,
      this.options().findIndex((option) => option.value === this.value()),
    ),
  );

  choose(value: string): void {
    if (value !== this.value()) {
      this.valueChange.emit(value);
    }
  }

  onKey(event: KeyboardEvent, index: number): void {
    const count = this.options().length;
    let next: number;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (index + 1) % count;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = (index - 1 + count) % count;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = count - 1;
    } else {
      return;
    }
    event.preventDefault();
    this.host.nativeElement.querySelectorAll<HTMLButtonElement>('.segment')[next]?.focus();
    this.choose(this.options()[next].value);
  }
}
