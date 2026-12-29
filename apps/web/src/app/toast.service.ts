import { Injectable, signal } from '@angular/core';

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface ToastOptions {
  detail?: string;
  action?: ToastAction;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  message = signal('');
  detail = signal('');
  action = signal<ToastAction | null>(null);
  type = signal<'success' | 'error' | 'info'>('info');
  private timeoutId?: ReturnType<typeof setTimeout>;

  show(
    message: string,
    type: 'success' | 'error' | 'info' = 'success',
    options: ToastOptions = {},
  ) {
    this.message.set(message);
    this.detail.set(options.detail ?? '');
    this.action.set(options.action ?? null);
    this.type.set(type);

    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = undefined;
    }

    // An error stays until it is dismissed, so it cannot disappear before it is read.
    if (type !== 'error') {
      // An action needs longer to reach than a plain confirmation.
      this.timeoutId = setTimeout(
        () => {
          this.message.set('');
          this.action.set(null);
        },
        options.action ? 8000 : 4000,
      );
    }
  }

  dismiss() {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = undefined;
    }
    this.message.set('');
    this.action.set(null);
  }

  runAction() {
    const action = this.action();
    this.dismiss();
    action?.run();
  }
}
