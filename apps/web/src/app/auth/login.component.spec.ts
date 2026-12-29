import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { LoginComponent } from './login.component';
import { ToastService } from '../toast.service';

describe('LoginComponent', () => {
  let attempts: string[];
  let navigations: unknown[][];
  let toasts: string[];
  let succeeds: boolean;
  let signInError: string | null = null;
  let setUp = true;

  function render() {
    attempts = [];
    navigations = [];
    toasts = [];
    succeeds = true;

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            loading: () => false,
            isSetUp: () => setUp,
            error: () => signInError,
            signIn: async (passphrase: string) => {
              attempts.push(passphrase);
              return succeeds;
            },
          },
        },
        { provide: ToastService, useValue: { show: (message: string) => toasts.push(message) } },
      ],
    });
    const router = TestBed.inject(Router);
    router.navigate = async (...args: unknown[]) => {
      navigations.push(args);
      return true;
    };
    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  let fixture: ComponentFixture<LoginComponent>;

  it('does not submit an empty passphrase', async () => {
    const component = render();

    await component.onSubmit();

    expect(attempts).toEqual([]);
    expect(navigations).toEqual([]);
  });

  it('signs in and navigates to Home', async () => {
    const component = render();
    component.passphrase.set('a passphrase');

    await component.onSubmit();

    expect(attempts).toEqual(['a passphrase']);
    expect(navigations[0][0]).toEqual(['/']);
    expect(toasts).toEqual([]);
  });

  it('does not navigate when sign-in fails', async () => {
    const component = render();
    succeeds = false;
    component.passphrase.set('wrong');

    await component.onSubmit();

    expect(attempts).toEqual(['wrong']);
    expect(navigations).toEqual([]);
    expect(toasts).toEqual([]);
  });

  it('labels the passphrase input and submits the form', async () => {
    const component = render();
    const element: HTMLElement = fixture.nativeElement;
    const input = element.querySelector<HTMLInputElement>('#login-passphrase')!;

    expect(element.querySelector('h1')?.textContent).toContain('Sign In');
    expect(element.querySelector('label[for="login-passphrase"]')?.textContent).toContain(
      'Passphrase',
    );
    expect(input.autocomplete).toBe('current-password');
    expect(element.querySelector('button')?.type).toBe('submit');

    component.passphrase.set('from enter');
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(attempts).toEqual(['from enter']);
  });

  it('shows a sign-in error inline and links it to the field', () => {
    signInError = 'Incorrect passphrase.';
    try {
      render();
      const element: HTMLElement = fixture.nativeElement;
      const input = element.querySelector<HTMLInputElement>('#login-passphrase')!;
      const error = element.querySelector('[role="alert"]')!;

      expect(error.textContent).toContain('Incorrect passphrase.');
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(input.getAttribute('aria-describedby')).toBe(error.id);
    } finally {
      signInError = null;
    }
  });

  it('greets the account last seen on this device by name', () => {
    localStorage.setItem('setout.account-name', 'Chiamaka Eze');
    try {
      render();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        'Welcome back, Chiamaka Eze',
      );
    } finally {
      localStorage.removeItem('setout.account-name');
    }
  });

  it('offers first-run setup only while the server is not set up', () => {
    render();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Set Up Setout');

    setUp = false;
    try {
      render();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain('Set Up Setout');
    } finally {
      setUp = true;
    }
  });
});
