import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

import { DrawerStack } from './drawer-stack.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <dialog
      #panel
      class="panel"
      tabindex="-1"
      [attr.aria-label]="title()"
      (cancel)="onCancel($event)"
      (close)="onDialogClose()"
      (click)="onBackdrop($event)"
      (keydown.escape)="onCancel($event)"
    >
      <header class="panel-head">
        <div class="titles">
          <h2 class="t-heading">{{ title() }}</h2>
          @if (subtitle()) {
            <p class="t-small">{{ subtitle() }}</p>
          }
        </div>
        <button type="button" class="close" aria-label="Close" (click)="closeRequested.emit()">
          <app-icon name="x" [size]="18" />
        </button>
      </header>
      <div class="panel-body">
        <ng-content />
      </div>
    </dialog>
  `,
  styles: [
    `
      .panel {
        position: fixed;
        margin: 0 0 0 auto;
        padding: 0;
        max-height: 100dvh;
        height: 100dvh;
        max-width: 100vw;
        color: var(--ink);
        top: 0;
        right: 0;
        bottom: 0;
        width: min(520px, 100vw);
        display: none;
        flex-direction: column;
        background: var(--surface);
        border: 0;
        border-left: 1px solid var(--rule);
        box-shadow: var(--shadow-pop);
        z-index: 41;
      }

      .panel[open] {
        display: flex;
      }

      .panel::backdrop {
        background: rgb(23 24 28 / 35%);
      }

      .panel-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 24px 28px 18px;
        border-bottom: 1px solid var(--hairline);
      }

      .titles {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }

      .titles p {
        margin: 0;
      }

      .t-heading {
        font-size: 22px;
      }

      .close {
        flex: none;
        width: 40px;
        height: 40px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        background: var(--surface);
        border: 1px solid var(--rule);
        border-radius: 10px;
        color: var(--ink-2);
        cursor: pointer;

        &:hover {
          background: var(--subtle);
          color: var(--ink);
        }
      }

      .panel-body {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        padding: 24px 28px 28px;
      }

      @media (max-width: 599px) {
        .panel {
          width: 100vw;
          border-left: none;
        }

        .panel-head {
          flex-direction: row-reverse;
          align-items: center;
          padding: 14px 16px 10px;
          border-bottom: none;
        }

        .titles {
          flex: 1;
          align-items: center;
          padding-right: 40px;
          text-align: center;
        }

        .t-heading {
          font: 600 16px/1.3 var(--font-text);
        }

        .close {
          border: none;
          background: transparent;
        }

        .panel-body {
          padding: 18px 16px 24px;
        }
      }
    `,
  ],
})
export class DrawerComponent {
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  private readonly drawers = inject(DrawerStack);

  constructor() {
    afterRenderEffect(() => {
      const panel = this.panel().nativeElement;
      if (this.open() && !panel.open) {
        panel.showModal();
        this.drawers.enter(panel);
        // A form names the field to start in; otherwise the dialog's own first control keeps focus.
        panel.querySelector<HTMLElement>('[data-autofocus]')?.focus();
      }
      if (!this.open() && panel.open) {
        panel.close();
        this.drawers.leave(panel);
      }
    });
    inject(DestroyRef).onDestroy(() => this.drawers.leave(this.panel().nativeElement));
  }

  onCancel(event: Event): void {
    event.preventDefault();
    this.closeRequested.emit();
  }

  onDialogClose(): void {
    this.drawers.leave(this.panel().nativeElement);
    if (this.open()) this.closeRequested.emit();
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target !== this.panel().nativeElement) return;
    const bounds = this.panel().nativeElement.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    )
      this.closeRequested.emit();
  }

  readonly open = input(false);
  readonly title = input('');
  readonly subtitle = input('');

  readonly closeRequested = output<void>();
}
