import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService, rememberedName } from './auth.service';
import { AuthFrameComponent } from './auth-frame.component';

@Component({
  selector: 'app-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterModule, AuthFrameComponent],
  template: `
    <app-auth-frame>
      <form class="auth-form" (ngSubmit)="onSubmit()">
        <div class="head">
          <h1 class="title">Sign In</h1>
          <span class="sub lead">{{ greeting }}</span>
        </div>

        <div class="field">
          <label for="login-passphrase">Passphrase</label>
          <input
            type="password"
            id="login-passphrase"
            name="passphrase"
            class="in tall"
            autocomplete="current-password"
            [attr.aria-invalid]="authService.error() ? 'true' : null"
            [attr.aria-describedby]="authService.error() ? 'login-error' : null"
            [(ngModel)]="passphrase"
          />
          @if (authService.error()) {
            <span id="login-error" role="alert" class="field-error">
              {{ authService.error() }}
            </span>
          }
        </div>

        <button
          type="submit"
          class="btn submit"
          [disabled]="!passphrase() || authService.loading()"
          [attr.aria-busy]="authService.loading() || null"
        >
          {{ authService.loading() ? 'Signing in…' : 'Sign In' }}
        </button>

        <p class="note">
          Forgot it? Reset the passphrase from the server with
          <code>make reset-passphrase</code>.
        </p>

        @if (!authService.isSetUp()) {
          <p class="sub switch">
            First time using Setout? <a routerLink="/setup" class="link">Set Up Setout</a>
          </p>
        }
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
        max-width: 380px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 20px;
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

      .tall {
        height: 50px;
      }

      .note {
        margin: 0;
        padding: 12px 14px;
        border: 1px solid var(--rule);
        border-radius: var(--radius-control);
        background: var(--surface);
        font-size: 13px;
        line-height: 1.5;
        color: var(--ink-2);
      }

      code {
        padding: 1px 6px;
        border-radius: 6px;
        background: var(--canvas);
        font-size: 12px;
        white-space: nowrap;
      }

      .switch {
        margin: 0;
      }
    `,
  ],
})
export class LoginComponent {
  passphrase = signal('');

  authService = inject(AuthService);
  router = inject(Router);

  readonly greeting = rememberedName() ? `Welcome back, ${rememberedName()}` : 'Welcome back.';

  async onSubmit() {
    if (!this.passphrase()) return;
    const success = await this.authService.signIn(this.passphrase());
    if (success) {
      await this.router.navigate(['/']);
    }
  }
}
