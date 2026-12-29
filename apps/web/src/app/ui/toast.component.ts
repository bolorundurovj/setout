import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
} from '@angular/core';

import { ToastService } from '../toast.service';
import { DrawerStack } from './drawer-stack.service';

/**
 * The one place toasts are shown. An open drawer is a modal dialog, which makes everything
 * outside it inert, so while one is open this element moves inside it and moves back once it
 * closes. The host is a manual popover, so the browser draws the toast above the drawer.
 */
@Component({
  selector: 'app-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { popover: 'manual', 'aria-live': 'polite' },
  template: `
    @if (toast.message(); as message) {
      <div
        [class]="'toast ' + toast.type()"
        [attr.role]="toast.type() === 'error' ? 'alert' : 'status'"
      >
        <span class="text">
          <span class="message">{{ message }}</span>
          @if (toast.detail()) {
            <span class="detail">{{ toast.detail() }}</span>
          }
        </span>
        @if (toast.action(); as action) {
          <button type="button" class="toast-action" (click)="toast.runAction()">
            {{ action.label }}
          </button>
        } @else {
          <button type="button" class="toast-close" aria-label="Dismiss" (click)="toast.dismiss()">
            &times;
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      position: fixed;
      inset: 20px 0 auto;
      z-index: 60;
      display: flex;
      justify-content: center;
      width: auto;
      height: auto;
      margin: 0;
      padding: 0 16px;
      border: 0;
      background: transparent;
      overflow: visible;
      pointer-events: none;
    }

    .toast {
      pointer-events: auto;
      max-width: min(480px, 100%);
      padding: 12px 12px 12px 18px;
      display: flex;
      align-items: center;
      gap: 14px;
      font: 400 13px/1.4 var(--font-text);
      color: #ffffff;
      background: #17181c;
      border: 1px solid #2a2c31;
      border-radius: 14px;
      box-shadow: 0 12px 32px rgb(23 24 28 / 30%);
    }

    .text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .message {
      font-weight: 600;
      font-size: 14px;
    }

    .detail {
      font-size: 12px;
      color: #c9cbcf;
    }

    @media (min-width: 600px) {
      .toast {
        max-width: 100%;
      }

      .text {
        white-space: nowrap;
      }

      .message,
      .detail {
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .toast-action {
      flex: none;
      height: 36px;
      padding: 0 14px;
      border: 1px solid #3f4248;
      border-radius: 10px;
      background: transparent;
      color: #ffffff;
      font: 600 14px/1 var(--font-text);
      cursor: pointer;

      &:hover {
        background: #2a2c31;
      }
    }

    .toast-close {
      flex: none;
      width: 28px;
      height: 28px;
      padding: 0;
      background: none;
      border: none;
      border-radius: 6px;
      color: #a0a3a9;
      font: 500 18px/1 var(--font-text);
      cursor: pointer;

      &:hover {
        color: #ffffff;
      }

      &:focus-visible {
        outline: 2px solid #6cc3c5;
      }
    }

    .toast.error {
      background: var(--danger-surface);
      color: var(--danger-ink);
      border-color: var(--danger-edge);

      .detail,
      .toast-close {
        color: var(--danger-ink);
      }
    }

    [data-theme='dark'] .toast:not(.error) {
      background: #2a2c31;
      border-color: #3c3f45;
    }
  `,
})
export class ToastComponent {
  readonly toast = inject(ToastService);
  private readonly drawers = inject(DrawerStack);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private home: Element | null = null;

  constructor() {
    afterRenderEffect(() => {
      const drawer = this.drawers.top();
      this.home ??= this.host.parentElement;
      const target = drawer ?? this.home;
      if (target && this.host.parentElement !== target) {
        target.appendChild(this.host);
      }
      // Kept open even when empty, so the live region is rendered before a message arrives.
      this.toast.message();
      this.raise();
    });
  }

  /** Reopening the popover moves it to the top of the top layer, above any drawer opened since. */
  private raise(): void {
    if (typeof this.host.showPopover !== 'function') {
      return;
    }
    if (this.host.matches(':popover-open')) {
      this.host.hidePopover();
    }
    this.host.showPopover();
  }
}
