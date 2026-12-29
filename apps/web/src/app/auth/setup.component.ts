import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { AuthFrameComponent } from './auth-frame.component';
import { IconComponent } from '../ui/icon.component';
import { ToastService } from '../toast.service';

const MIN_LENGTH = 8;

@Component({
  selector: 'app-setup',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, AuthFrameComponent, IconComponent],
  template: `
    <app-auth-frame>
      <form class="auth-form" (ngSubmit)="onSubmit()">
        <div class="head">
          <span class="lbl">First run</span>
          <h1 class="title">Set Up Setout</h1>
          <span class="sub lead">One account with a passphrase. No email needed.</span>
        </div>

        <div class="field">
          <label for="setup-name">Account Name</label>
          <input
            type="text"
            id="setup-name"
            name="name"
            class="in"
            autocomplete="name"
            [(ngModel)]="name"
          />
        </div>
        <div class="field">
          <label for="setup-email">Email <span class="optional">&middot; Optional</span></label>
          <input
            type="email"
            id="setup-email"
            name="email"
            class="in"
            autocomplete="email"
            placeholder="you@example.com"
            [(ngModel)]="email"
          />
        </div>
        <div class="field">
          <label for="setup-passphrase">Passphrase</label>
          <input
            type="password"
            id="setup-passphrase"
            name="passphrase"
            class="in"
            autocomplete="new-password"
            aria-describedby="setup-checks"
            [(ngModel)]="passphrase"
          />
        </div>
        <div class="field">
          <label for="setup-confirmPassphrase">Confirm Passphrase</label>
          <input
            type="password"
            id="setup-confirmPassphrase"
            name="confirmPassphrase"
            class="in"
            autocomplete="new-password"
            aria-describedby="setup-checks"
            [attr.aria-invalid]="passphraseMismatch() ? 'true' : null"
            [(ngModel)]="confirmPassphrase"
          />
        </div>

        <div id="setup-checks" class="checks">
          <span class="check" [class.met]="longEnough()">
            @if (longEnough()) {
              <app-icon name="check" [size]="14" />
            } @else {
              <span class="pending" aria-hidden="true"></span>
            }
            At least 8 characters
          </span>
          @if (passphraseMismatch()) {
            <span class="check bad" role="alert">
              <app-icon name="x" [size]="14" />
              Passphrases do not match
            </span>
          } @else {
            <span class="check" [class.met]="matches()">
              @if (matches()) {
                <app-icon name="check" [size]="14" />
              } @else {
                <span class="pending" aria-hidden="true"></span>
              }
              Passphrases match
            </span>
          }
        </div>

        @if (authService.error()) {
          <p role="alert" class="field-error">{{ authService.error() }}</p>
        }

        <button
          type="submit"
          class="btn submit"
          [disabled]="!isValid() || authService.loading()"
          [attr.aria-busy]="authService.loading() || null"
        >
          {{ authService.loading() ? 'Setting up…' : 'Create Account' }}
        </button>

        <span class="sub">Use this passphrase to sign in on your other devices.</span>
      </form>
    </app-auth-frame>
  `,
  styles: [
    `
      :host {
        flex: 1;
        display: flex;
      }

      app-auth-frame {
        flex: 1;
      }

      .auth-form {
        display: flex;
        flex-direction: column;
        gap: 18px;
      }

      .head {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .title {
        margin: 0;
        font: 600 30px/normal var(--font-head);
        color: var(--ink);
      }

      .submit {
        width: 100%;
        height: 50px;
        font-size: 15px;
      }

      .lead {
        font-size: 14px;
      }

      .optional {
        font-weight: 400;
        color: var(--ink-3);
      }

      .checks {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 16px;
      }

      .check {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 13px;
        line-height: 16px;
        color: var(--ink-3);
      }

      .pending {
        width: 14px;
        height: 14px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .pending::before {
        content: '';
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--ink-4);
      }

      .check.met {
        color: var(--ok-ink);
      }

      .check.bad {
        color: var(--danger-ink);
      }

      .field-error {
        margin: 0;
      }
    `,
  ],
})
export class SetupComponent {
  name = signal('');
  email = signal('');
  passphrase = signal('');
  confirmPassphrase = signal('');

  authService = inject(AuthService);
  router = inject(Router);

  toast = inject(ToastService);

  readonly longEnough = computed(() => this.passphrase().length >= MIN_LENGTH);
  readonly matches = computed(
    () => this.passphrase().length > 0 && this.passphrase() === this.confirmPassphrase(),
  );

  passphraseMismatch() {
    return (
      this.passphrase() &&
      this.confirmPassphrase() &&
      this.passphrase() !== this.confirmPassphrase()
    );
  }

  isValid() {
    return (
      this.name().trim() &&
      this.passphrase() &&
      this.passphrase().length >= MIN_LENGTH &&
      this.confirmPassphrase() === this.passphrase()
    );
  }

  async onSubmit() {
    if (!this.isValid()) return;

    const success = await this.authService.setup(
      this.name().trim(),
      this.email().trim() || undefined,
      this.passphrase(),
    );
    if (success) {
      this.toast.show('Account created.');
      await this.router.navigate(['/']);
    }
  }
}
