import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  afterRenderEffect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { IconComponent } from '../ui/icon.component';

let nextId = 0;

/**
 * A trigger that opens a small popover with projected content, used for the list
 * filters, the sort menu, row actions and Choose Category.
 */
@Component({
  selector: 'app-filter-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <button
      #trigger
      type="button"
      [class]="triggerClass()"
      [class.on]="active()"
      [attr.aria-label]="label() || null"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="popId"
      (click)="toggle()"
    >
      @if (variant() === 'icon') {
        <app-icon name="more" [size]="18" />
      } @else {
        <span class="text">{{ text() }}</span>
        @if (caret()) {
          <app-icon name="chevron-down" [size]="14" />
        }
      }
    </button>
    @if (open()) {
      <div
        #pop
        class="pop"
        role="dialog"
        tabindex="-1"
        [id]="popId"
        [class.end]="align() === 'end'"
        [attr.aria-label]="label() || text()"
      >
        <ng-content />
      </div>
    }
  `,
  styles: [
    `
      :host {
        position: relative;
        display: inline-flex;
      }

      .text {
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 220px;
      }

      .icon-trigger {
        width: 34px;
        height: 34px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        background: none;
        border: 1px solid transparent;
        border-radius: 10px;
        color: var(--ink-3);
        cursor: pointer;

        &:hover,
        &[aria-expanded='true'] {
          background: var(--hover);
          border-color: var(--rule);
          color: var(--ink);
        }
      }

      .dashed {
        height: 30px;
        padding: 0 10px;
        background: var(--surface);
        border: 1px dashed var(--warn-edge);
        border-radius: 8px;
        font: 500 13px/1 var(--font-text);
        color: var(--warn-ink);
        cursor: pointer;
        white-space: nowrap;

        &:hover {
          background: var(--warn-surface);
        }
      }

      .pop {
        position: absolute;
        z-index: 30;
        top: calc(100% + 6px);
        left: 0;
        min-width: 240px;
        max-width: min(340px, calc(100vw - 32px));
        padding: 8px;
        background: var(--surface);
        border: 1px solid var(--rule);
        border-radius: var(--radius-control);
        box-shadow: var(--shadow-pop);

        &:focus {
          outline: none;
        }
      }

      .pop.end {
        left: auto;
        right: 0;
      }
    `,
  ],
})
export class FilterMenuComponent {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly pop = viewChild<ElementRef<HTMLElement>>('pop');

  readonly text = input('');
  readonly label = input('');
  readonly active = input(false);
  readonly caret = input(false);
  readonly variant = input<'chip' | 'icon' | 'dashed'>('chip');
  readonly align = input<'start' | 'end'>('start');

  readonly open = signal(false);
  protected readonly popId = `filter-menu-${nextId++}`;
  private focusOnOpen = false;

  constructor() {
    afterRenderEffect(() => {
      const pop = this.pop()?.nativeElement;
      if (!pop || !this.focusOnOpen) return;
      this.focusOnOpen = false;
      const first = pop.querySelector<HTMLElement>(
        'input, button[aria-pressed="true"], button, select',
      );
      (first ?? pop).focus();
    });
  }

  triggerClass(): string {
    switch (this.variant()) {
      case 'icon':
        return 'icon-trigger';
      case 'dashed':
        return 'dashed';
      default:
        return 'chip';
    }
  }

  toggle(): void {
    if (this.open()) {
      this.close();
      return;
    }
    this.focusOnOpen = true;
    this.open.set(true);
  }

  close(returnFocus = true): void {
    if (!this.open()) return;
    this.open.set(false);
    if (returnFocus) this.trigger().nativeElement.focus();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.close(false);
    }
  }

  @HostListener('keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (!this.open()) return;
    // Keeps Escape from also closing a drawer this menu sits in.
    event.stopPropagation();
    event.preventDefault();
    this.close();
  }
}
