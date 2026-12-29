import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

/**
 * The single New Expense entry point used by page headers, the phone tab bar,
 * quick open and the N key. Inside a project the project's own sheet opens;
 * anywhere else a sheet opens that asks for the project first.
 */
@Injectable({
  providedIn: 'root',
})
export class NewExpenseService {
  private readonly router = inject(Router);

  readonly pickerOpen = signal(false);

  open(projectId: string | null = this.currentProjectId()): void {
    if (projectId) {
      this.pickerOpen.set(false);
      void this.router.navigate(['/projects', projectId, 'expenses'], {
        queryParams: { expense: 'new' },
      });
      return;
    }
    this.pickerOpen.set(true);
  }

  close(): void {
    this.pickerOpen.set(false);
  }

  currentProjectId(): string | null {
    const match = /^\/projects\/([^/?#]+)/.exec(this.router.url);
    return match ? decodeURIComponent(match[1]) : null;
  }
}
