import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';
export type ButtonSize = 'compact' | 'small' | 'large';

@Component({
  selector: 'app-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      [type]="type()"
      [class]="'btn btn-' + variant() + ' btn-' + size()"
      [disabled]="disabled() || loading()"
      [attr.aria-busy]="loading() ? 'true' : null"
      (click)="pressed.emit()"
    >
      <ng-content />
    </button>
  `,
  styles: [
    `
      :host {
        display: inline-block;
      }

      :host(.block) {
        display: block;
      }

      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        height: 44px;
        padding: 0 18px;
        border: 1px solid transparent;
        border-radius: 12px;
        font: 600 14px/1 var(--font-text);
        white-space: nowrap;
        cursor: pointer;
        transition:
          background 0.15s,
          border-color 0.15s;

        &:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      }

      .btn-small {
        height: 34px;
        padding: 0 12px;
        border-radius: 10px;
        font-size: 13px;
      }

      .btn-large {
        width: 100%;
        height: 48px;
        font-size: 15px;
      }

      .btn-primary {
        background: var(--accent);
        color: var(--on-accent);

        &:hover:not(:disabled) {
          background: var(--accent-strong);
        }
      }

      .btn-secondary {
        padding-inline: 16px;
        background: var(--surface);
        border-color: var(--rule-strong);
        color: var(--ink);
        font-weight: 500;

        &:hover:not(:disabled) {
          background: var(--subtle);
        }
      }

      .btn-danger {
        background: var(--danger-surface);
        border-color: var(--danger-edge);
        color: var(--danger-ink);

        &:hover:not(:disabled) {
          border-color: var(--danger);
        }
      }
    `,
  ],
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('compact');
  readonly type = input<'button' | 'submit'>('button');
  readonly disabled = input(false);
  readonly loading = input(false);

  readonly pressed = output<void>();
}
