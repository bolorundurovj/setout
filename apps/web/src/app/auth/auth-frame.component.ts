import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LogoComponent } from '../ui/logo.component';

// Two-column frame for Sign In and Setup: a brand panel and the form centred on the canvas.
@Component({
  selector: 'app-auth-frame',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LogoComponent],
  template: `
    <div class="frame">
      <!-- The brand panel keeps the dark palette in both themes. -->
      <aside class="brand-panel" data-theme="dark">
        <div class="brand">
          <app-logo [size]="40" />
          <span class="brand-name">Setout</span>
        </div>
        <div class="pitch">
          <p class="pitch-title">Set it out before you build it.</p>
          <p class="pitch-body">
            Budgets by category, every expense as it happens, and what is still owed, on your own
            server.
          </p>
        </div>
        <span class="host">Self-hosted &middot; {{ host }}</span>
      </aside>
      <div class="form-side">
        <div class="form-box">
          <ng-content />
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        flex: 1;
        display: flex;
        min-height: 100vh;
        min-height: 100dvh;
      }

      .frame {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
      }

      .brand-panel {
        flex: 1 1 420px;
        padding: 48px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 40px;
        background: var(--subtle);
        color: var(--ink);
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .brand-name {
        font: 600 22px/1 var(--font-head);
      }

      .pitch {
        display: flex;
        flex-direction: column;
        gap: 16px;
        max-width: 440px;
      }

      .pitch-title {
        margin: 0;
        font: 600 36px/1.15 var(--font-head);
      }

      .pitch-body {
        margin: 0;
        font-size: 15px;
        line-height: 1.6;
        color: var(--ink-2);
      }

      .host {
        font-size: 13px;
        color: var(--ink-4);
      }

      .form-side {
        flex: 999 1 480px;
        display: flex;
        justify-content: center;
        padding: 48px 24px;
        background: var(--canvas);
      }

      /* Auto margins centre the form without clipping its top when it is taller than the
         viewport, which align-items: center does not. */
      .form-box {
        width: 100%;
        max-width: 460px;
        margin: auto 0;
      }

      @media (max-width: 899px) {
        :host {
          min-height: 0;
        }

        .brand-panel {
          flex-basis: 100%;
          padding: 20px 24px;
          gap: 0;
        }

        .pitch,
        .host {
          display: none;
        }

        .form-side {
          padding: 40px 24px 48px;
        }
      }

      @media (max-width: 599px) {
        .brand-panel {
          padding: 16px;
        }

        .form-side {
          padding: 28px 16px 40px;
        }
      }
    `,
  ],
})
export class AuthFrameComponent {
  readonly host = location.hostname;
}
