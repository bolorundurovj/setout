import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { Counts } from '@setout/api-client';
import { App } from './app';
import { AuthService } from './auth/auth.service';
import { CountsService } from './counts.service';
import { NewExpenseService } from './expenses/new-expense.service';

describe('App', () => {
  it('renders the router outlet', async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('router-outlet')).toBeTruthy();
  });

  describe('navigation badges', () => {
    let loads: number;
    let element: HTMLElement;

    function render(counts: Counts | null) {
      loads = 0;
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [App],
        providers: [
          provideRouter([]),
          {
            provide: AuthService,
            useValue: { isAuthenticated: () => true, user: () => ({ name: 'Chiamaka Bello' }) },
          },
          {
            provide: CountsService,
            useValue: {
              projects: () => counts?.projects ?? 0,
              vendors: () => counts?.vendors ?? 0,
              items: () => counts?.items ?? 0,
              people: () => counts?.people ?? 0,
              lands: () => counts?.lands ?? 0,
              load: async () => {
                loads += 1;
              },
            },
          },
        ],
      });
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      element = fixture.nativeElement as HTMLElement;
      return fixture.componentInstance;
    }

    it('loads the counts once signed in', () => {
      render({ projects: 1, vendors: 0, items: 0, people: 0, lands: 0 });
      expect(loads).toBe(1);
    });

    it('shows each nav badge from the counts response', () => {
      const app = render({ projects: 2, vendors: 6, items: 4, people: 3, lands: 5 });
      const badges = new Map(app.appNav.map((item) => [item.key, item.badge()]));
      expect(badges.get('projects')).toBe('2');
      expect(badges.get('vendors')).toBe('6');
      expect(badges.get('items')).toBe('4');
      expect(badges.get('people')).toBe('3');
      expect(badges.get('lands')).toBe('5');
    });

    it('shows no badge for a zero count', () => {
      const app = render(null);
      expect(app.appNav.map((item) => item.badge())).toEqual(['', '', '', '', '', '']);
    });

    it('shows a distinct icon beside every nav item', () => {
      const app = render(null);

      expect(element.querySelectorAll('.nav .nav-item app-icon svg').length).toBe(
        app.appNav.length,
      );
      expect(new Set(app.appNav.map((item) => item.icon)).size).toBe(app.appNav.length);
    });

    it('has no nav heading', () => {
      render(null);

      expect(element.querySelector('.nav-label')).toBeNull();
      expect(element.querySelector('nav.nav')).toBeTruthy();
    });

    it('marks Home active only on the exact / route', () => {
      const app = render(null);
      const home = app.appNav.find((item) => item.key === 'home');
      expect(home?.path).toBe('/');
      expect(home?.exact).toBe(true);
      expect(app.appNav.filter((item) => item.exact).length).toBe(1);
    });
  });

  describe('the menu on a narrow screen', () => {
    function render() {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [App],
        providers: [
          provideRouter([{ path: 'vendors', children: [] }]),
          {
            provide: AuthService,
            useValue: { isAuthenticated: () => true, user: () => ({ name: 'Chiamaka Bello' }) },
          },
          {
            provide: CountsService,
            useValue: {
              projects: () => 0,
              vendors: () => 0,
              items: () => 0,
              people: () => 0,
              lands: () => 0,
              load: () => Promise.resolve(),
            },
          },
        ],
      });
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      return fixture;
    }

    afterEach(() => {
      document.body.classList.remove('nav-locked');
    });

    it('opens the menu from the More tab in the tab bar', () => {
      const fixture = render();
      const element = fixture.nativeElement as HTMLElement;
      const more = element.querySelector<HTMLButtonElement>('.tabbar [aria-label="More"]')!;

      expect(more.getAttribute('aria-controls')).toBe('app-sidebar');
      expect(more.getAttribute('aria-expanded')).toBe('false');

      more.click();
      fixture.detectChanges();

      expect(fixture.componentInstance.navOpen()).toBe(true);
      expect(more.getAttribute('aria-expanded')).toBe('true');
    });

    it('lists Home, Projects, New Expense, Search and More in the tab bar', () => {
      const element = render().nativeElement as HTMLElement;
      const names = [...element.querySelectorAll('.tabbar > *')].map(
        (child) => child.getAttribute('aria-label') ?? child.textContent?.trim(),
      );

      expect(names).toEqual(['Home', 'Projects', 'New Expense', 'Search', 'More']);
    });

    it('shows the backdrop and locks scrolling only while the menu is open', () => {
      const fixture = render();
      const element = fixture.nativeElement as HTMLElement;

      expect(element.querySelector('.nav-backdrop')).toBeNull();
      expect(document.body.classList.contains('nav-locked')).toBe(false);

      fixture.componentInstance.toggleNav();
      fixture.detectChanges();

      expect(element.querySelector('.nav-backdrop')).toBeTruthy();
      expect(document.body.classList.contains('nav-locked')).toBe(true);
    });

    it('closes when the backdrop is clicked', () => {
      const fixture = render();
      const element = fixture.nativeElement as HTMLElement;
      fixture.componentInstance.toggleNav();
      fixture.detectChanges();

      element.querySelector<HTMLButtonElement>('.nav-backdrop')?.click();
      fixture.detectChanges();

      expect(fixture.componentInstance.navOpen()).toBe(false);
      expect(document.body.classList.contains('nav-locked')).toBe(false);
    });

    it('closes on Escape', () => {
      const fixture = render();
      fixture.componentInstance.toggleNav();
      fixture.detectChanges();

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();

      expect(fixture.componentInstance.navOpen()).toBe(false);
    });

    it('closes after a navigation ends', async () => {
      const fixture = render();
      fixture.componentInstance.toggleNav();
      fixture.detectChanges();

      await TestBed.inject(Router).navigate(['/vendors']);
      fixture.detectChanges();

      expect(fixture.componentInstance.navOpen()).toBe(false);
      expect(document.body.classList.contains('nav-locked')).toBe(false);
    });

    it('moves focus into the menu and returns it to the toggle on close', () => {
      const fixture = render();
      const element = fixture.nativeElement as HTMLElement;
      const toggle = element.querySelector<HTMLButtonElement>('.tabbar [aria-label="More"]')!;
      toggle.focus();

      toggle.click();
      fixture.detectChanges();
      expect(element.querySelector('.sidebar')?.contains(document.activeElement)).toBe(true);
      expect(element.querySelector('.content')?.hasAttribute('inert')).toBe(true);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(document.activeElement).toBe(toggle);
      expect(element.querySelector('.content')?.hasAttribute('inert')).toBe(false);
    });

    it('keeps Tab inside the open menu', () => {
      const fixture = render();
      const element = fixture.nativeElement as HTMLElement;
      fixture.componentInstance.toggleNav();
      fixture.detectChanges();
      const sidebar = element.querySelector<HTMLElement>('.sidebar')!;
      const focusables = Array.from(
        sidebar.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input'),
      );
      const first = focusables[0];
      const last = focusables.at(-1)!;

      last.focus();
      const forward = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      last.dispatchEvent(forward);
      expect(forward.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(first);

      const back = new KeyboardEvent('keydown', {
        key: 'Tab',
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      });
      first.dispatchEvent(back);
      expect(document.activeElement).toBe(last);
    });

    it('does not trap Tab while the menu is closed', () => {
      const fixture = render();
      const sidebar = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
        '.sidebar',
      )!;
      const last = Array.from(sidebar.querySelectorAll<HTMLElement>('button')).at(-1)!;
      last.focus();
      const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });

      last.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
    });
  });

  describe('keyboard shortcuts', () => {
    let opened: (string | null | undefined)[];

    function render() {
      opened = [];
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [App],
        providers: [
          provideRouter([]),
          {
            provide: AuthService,
            useValue: { isAuthenticated: () => true, user: () => ({ name: 'Tunde Eze' }) },
          },
          {
            provide: CountsService,
            useValue: {
              projects: () => 0,
              vendors: () => 0,
              items: () => 0,
              people: () => 0,
              lands: () => 0,
              load: () => Promise.resolve(),
            },
          },
          {
            provide: NewExpenseService,
            useValue: {
              open: (id?: string | null) => opened.push(id),
              pickerOpen: () => false,
              close: () => undefined,
            },
          },
        ],
      });
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      return fixture;
    }

    function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      target.dispatchEvent(event);
      return event;
    }

    it('opens New Expense with N', () => {
      render();
      const event = press('n');

      expect(opened.length).toBe(1);
      expect(event.defaultPrevented).toBe(true);
    });

    it('opens quick open with a slash', () => {
      const fixture = render();
      fixture.componentInstance.openQuickOpen = vi.fn();

      press('/');

      expect(fixture.componentInstance.openQuickOpen).toHaveBeenCalled();
    });

    it('ignores shortcuts with a modifier key or while typing', () => {
      const fixture = render();
      const input = document.createElement('input');
      document.body.appendChild(input);

      press('n', { ctrlKey: true });
      press('n', { metaKey: true });
      press('n', {}, input);
      press('/', {}, input);

      expect(opened.length).toBe(0);
      expect(fixture.componentInstance.quickOpen()).toBe(false);
      input.remove();
    });
  });
});
