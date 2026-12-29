import {
  Component,
  ElementRef,
  HostListener,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './auth/auth.service';
import { CountsService } from './counts.service';
import { NewExpenseSheetComponent } from './expenses/new-expense-sheet.component';
import { NewExpenseService } from './expenses/new-expense.service';
import { QuickOpenComponent } from './search/quick-open.component';
import { ToastService } from './toast.service';
import { IconComponent, type IconName } from './ui/icon.component';
import { LogoComponent } from './ui/logo.component';
import { ToastComponent } from './ui/toast.component';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]';

interface NavItem {
  key: string;
  name: string;
  icon: IconName;
  path?: string;
  badge: () => string;
  exact?: boolean;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    IconComponent,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    LogoComponent,
    NewExpenseSheetComponent,
    QuickOpenComponent,
    ToastComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  toast = inject(ToastService);
  auth = inject(AuthService);
  private readonly counts = inject(CountsService);

  readonly navOpen = signal(false);
  private readonly sidebar = viewChild<ElementRef<HTMLElement>>('sidebar');
  private returnFocus: HTMLElement | null = null;
  private focusedOpen = false;
  private readonly router = inject(Router);
  readonly newExpense = inject(NewExpenseService);
  readonly host = location.hostname;
  readonly quickOpen = signal(false);
  private quickOpenReturn: HTMLElement | null = null;

  readonly userName = computed(() => this.auth.user()?.name || 'Owner');
  readonly initials = computed(() =>
    this.userName()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join(''),
  );

  readonly appNav: NavItem[] = [
    { key: 'home', name: 'Home', icon: 'home', path: '/', badge: () => '', exact: true },
    {
      key: 'projects',
      icon: 'projects',
      name: 'Projects',
      path: '/projects',
      badge: () => this.badgeLabel(this.counts.projects()),
    },
    {
      key: 'lands',
      icon: 'land',
      name: 'Land',
      path: '/lands',
      badge: () => this.badgeLabel(this.counts.lands()),
    },
    {
      key: 'vendors',
      icon: 'vendors',
      name: 'Vendors',
      path: '/vendors',
      badge: () => this.badgeLabel(this.counts.vendors()),
    },
    {
      key: 'items',
      icon: 'items',
      name: 'Items',
      path: '/items',
      badge: () => this.badgeLabel(this.counts.items()),
    },
    {
      key: 'people',
      icon: 'people',
      name: 'People',
      path: '/people',
      badge: () => this.badgeLabel(this.counts.people()),
    },
  ];

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        void this.counts.load();
      }
    });

    // Locks body scroll while the navigation drawer overlays the page.
    effect(() => {
      document.body.classList.toggle('nav-locked', this.navOpen());
    });

    afterRenderEffect(() => {
      const open = this.navOpen();
      if (open === this.focusedOpen) {
        return;
      }
      this.focusedOpen = open;
      if (open) {
        this.returnFocus = document.activeElement as HTMLElement | null;
        this.sidebarFocusables()[0]?.focus();
        return;
      }
      const target = this.returnFocus;
      this.returnFocus = null;
      if (target?.isConnected) {
        target.focus();
      }
    });

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeNav());
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeNav();
  }

  private badgeLabel(total: number): string {
    return total > 0 ? String(total) : '';
  }

  openQuickOpen(): void {
    this.closeNav();
    this.quickOpenReturn = document.activeElement as HTMLElement | null;
    this.quickOpen.set(true);
  }

  closeQuickOpen(): void {
    this.quickOpen.set(false);
    const target = this.quickOpenReturn;
    this.quickOpenReturn = null;
    if (target?.isConnected) {
      queueMicrotask(() => target.focus());
    }
  }

  // N opens New Expense and / opens quick open, except while typing, composing,
  // holding a modifier or working in an open dialog.
  @HostListener('document:keydown', ['$event'])
  onShortcut(event: KeyboardEvent): void {
    if (!this.auth.isAuthenticated() || event.defaultPrevented || event.isComposing) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')
    )
      return;
    if (document.querySelector('dialog[open]')) return;
    if (event.key === '/') {
      event.preventDefault();
      this.openQuickOpen();
    } else if ((event.key === 'n' || event.key === 'N') && !event.shiftKey) {
      event.preventDefault();
      this.closeNav();
      this.newExpense.open();
    }
  }

  toggleNav(): void {
    this.navOpen.update((open) => !open);
  }

  closeNav(): void {
    this.navOpen.set(false);
  }

  @HostListener('keydown', ['$event'])
  onSidebarKey(event: KeyboardEvent): void {
    if (!this.navOpen() || event.key !== 'Tab') {
      return;
    }
    const focusables = this.sidebarFocusables();
    const first = focusables[0];
    const last = focusables.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  private sidebarFocusables(): HTMLElement[] {
    const sidebar = this.sidebar()?.nativeElement;
    return sidebar ? Array.from(sidebar.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
  }

  async signOut(): Promise<void> {
    if (await this.auth.logout()) {
      await this.router.navigate(['/login']);
    } else {
      this.toast.show('Could not sign out. Try again.', 'error');
    }
  }
}
