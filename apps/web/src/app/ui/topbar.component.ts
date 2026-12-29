import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// Page header: an eyebrow line (a date or breadcrumbs projected with [crumbs]),
// the page title, an optional subtitle and the page's actions.
@Component({
  selector: 'app-topbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="crumb-row">
      <ng-content select="nav[crumbs]" />
    </div>
    <header class="topbar">
      <div class="titles">
        <ng-content select="[crumbs]" />
        @if (eyebrow()) {
          <span [class]="large() ? 'lbl' : 'sub'">{{ eyebrow() }}</span>
        }
        <h1 class="t-display" [class.large]="large()">{{ title() }}</h1>
        @if (subtitle()) {
          <span class="subtitle">{{ subtitle() }}</span>
        }
      </div>
      <div class="actions">
        <ng-content />
      </div>
    </header>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
        max-width: var(--page-max);
        margin-inline: auto;
        padding: 28px 40px 0;
      }

      .t-display.large {
        font-size: 32px;
      }

      .crumb-row {
        margin-bottom: 22px;
      }

      .crumb-row:empty {
        display: none;
      }

      .topbar {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
      }

      .titles {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
      }

      .subtitle {
        font-size: 14px;
        color: var(--ink-3);
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
      }

      .actions:empty {
        display: none;
      }

      @media (max-width: 899px) {
        :host {
          padding: 24px 24px 0;
        }
      }

      @media (max-width: 599px) {
        :host {
          padding: 24px 20px 0;
        }

        .titles {
          gap: 2px;
        }

        .t-display,
        .t-display.large {
          font-size: 28px;
        }
      }
    `,
  ],
})
export class TopbarComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly eyebrow = input('');
  // Home's header is a step larger than other pages, with a small date label above it.
  readonly large = input(false);
}
