import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Api, type Backup, type HomeSummary, type Install } from '@setout/api-client';
import { AuthService } from '../auth/auth.service';
import { ProjectService } from '../projects/project.service';
import { ThemeService } from '../theme.service';
import { ToastService } from '../toast.service';
import type { RequestStatus } from '../ui/request-status';
import { InstallService } from './install.service';
import { SettingsComponent } from './settings.component';

function install(overrides: Partial<Install> = {}): Install {
  return {
    version: '0.4.0',
    migration: '0003_agreements_and_advances',
    data_bytes: 2_306_867,
    data_changed_at: '2026-08-17T09:14:00Z',
    ...overrides,
  };
}

function backup(overrides: Partial<Backup> = {}): Backup {
  return {
    format: 1,
    app_version: '0.4.0',
    migration: '0003_agreements_and_advances',
    exported_at: '2026-08-17T09:14:00Z',
    row_counts: { project: 2, expense: 15 },
    tables: { project: [], expense: [] },
    ...overrides,
  };
}

describe('SettingsComponent', () => {
  let toasts: { message: string; type?: string }[];
  let renamed: string[];
  let passphrases: { current: string; next: string }[];
  let appearances: string[];
  let loads: number;
  let renameResult: boolean;
  let passphraseResult: boolean;
  let exportResult: Backup | null;
  let restoreResult: { row_counts: Record<string, number>; signed_out: boolean } | null;
  let restores: { backup: Backup; accept: boolean; passphrase: string }[];
  let exportedWith: string[];
  let navigations: unknown[][];
  let defaultCurrencies: string[];
  let defaultCurrencyResult: boolean;
  let currencies: { code: string; name: string; exponent: number }[];
  let homeSummary: Partial<HomeSummary>;
  let fixture: ReturnType<typeof TestBed.createComponent<SettingsComponent>>;
  let installStatus: RequestStatus;
  let logoutResult: boolean;

  beforeEach(() => {
    homeSummary = { currencies: [], currency_code: null };
  });

  function render(
    installation: Install | null = install(),
    authError = 'Could not save the account name.',
    defaultCurrency: string | null = null,
  ) {
    installStatus = installation ? 'ready' : 'error';
    toasts = [];
    renamed = [];
    passphrases = [];
    appearances = [];
    loads = 0;
    renameResult = true;
    logoutResult = true;
    passphraseResult = true;
    exportResult = backup();
    restoreResult = { row_counts: { project: 2 }, signed_out: true };
    restores = [];
    exportedWith = [];
    navigations = [];
    defaultCurrencies = [];
    defaultCurrencyResult = true;
    currencies = [
      { code: 'NGN', name: 'Nigerian naira', exponent: 2 },
      { code: 'USD', name: 'US dollar', exponent: 2 },
    ];

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [SettingsComponent],
      providers: [
        provideRouter([]),
        { provide: Api, useValue: { invoke: async () => homeSummary } },
        {
          provide: AuthService,
          useValue: {
            user: () => ({ id: 'u1', name: 'Vee', email: null, base_currency: defaultCurrency }),
            error: () => authError,
            checkStatus: async () => undefined,
            logout: async () => logoutResult,
            rename: async (name: string) => {
              renamed.push(name);
              return renameResult;
            },
            changePassphrase: async (current: string, next: string) => {
              passphrases.push({ current, next });
              return passphraseResult;
            },
            setBaseCurrency: async (code: string) => {
              defaultCurrencies.push(code);
              return defaultCurrencyResult;
            },
          },
        },
        {
          provide: ProjectService,
          useValue: {
            currencies: () => currencies,
            loadCurrencies: async () => undefined,
          },
        },
        {
          provide: ThemeService,
          useValue: {
            theme: () => 'dark',
            choice: () => 'system',
            followsSystem: () => true,
            choose: (choice: string) => void appearances.push(choice),
          },
        },
        {
          provide: InstallService,
          useValue: {
            install: () => installation,
            status: () => installStatus,
            exporting: () => false,
            error: () => 'Could not create the backup.',
            loading: () => false,
            restoring: () => false,
            load: async () => void (loads += 1),
            export: async (passphrase: string) => {
              exportedWith.push(passphrase);
              return exportResult;
            },
            restore: async (given: Backup, accept: boolean, passphrase: string) => {
              restores.push({ backup: given, accept, passphrase });
              return restoreResult;
            },
          },
        },
        {
          provide: ToastService,
          useValue: {
            show: (message: string, type?: string) => void toasts.push({ message, type }),
          },
        },
      ],
    });
    const router = TestBed.inject(Router);
    router.navigate = async (commands: unknown[]) => {
      navigations.push(commands);
      return true;
    };
    fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  async function ready(installation: Install | null = install()) {
    const component = render(installation);
    component.backupPassphrase.set('password123');
    await Promise.resolve();
    return component;
  }

  it('loads the server details on init', async () => {
    await ready();
    expect(loads).toBe(1);
  });

  it('initialises the account name from the signed-in user', async () => {
    const component = await ready();
    expect(component.name()).toBe('Vee');
    expect(component.nameChanged()).toBe(false);
  });

  it('offers to save the name only when it changed and is not blank', async () => {
    const component = await ready();
    component.name.set('  Vee  ');
    expect(component.nameChanged()).toBe(false);

    component.name.set('  ');
    expect(component.nameChanged()).toBe(false);

    component.name.set('Bolu');
    expect(component.nameChanged()).toBe(true);
  });

  it('saves the name trimmed', async () => {
    const component = await ready();
    component.name.set('  Bolu  ');

    await component.saveName();

    expect(renamed).toEqual(['Bolu']);
    expect(toasts[0].message).toBe('Account name saved.');
  });

  it('shows the error when the name fails to save', async () => {
    const component = await ready();
    renameResult = false;
    component.name.set('Bolu');

    await component.saveName();

    expect(toasts[0]).toEqual({ message: 'Could not save the account name.', type: 'error' });
  });

  it('describes the appearance setting when following the system', async () => {
    const component = await ready();
    expect(component.appearanceNote()).toContain('Follows your device setting');
    expect(component.appearanceNote()).toContain('Dark now');
  });

  it('passes the appearance choice to the theme', async () => {
    const component = await ready();
    component.selectAppearance('light');
    expect(appearances).toEqual(['light']);
  });

  it('blocks the passphrase change until all three fields are valid', async () => {
    const component = await ready();
    component.startPassphrase();
    expect(component.passphraseError()).toBe('Enter the current passphrase.');

    component.currentPassphrase.set('password123');
    component.newPassphrase.set('short');
    expect(component.passphraseError()).toContain('at least eight');

    component.newPassphrase.set('a longer secret');
    component.confirmPassphrase.set('a longer secre');
    expect(component.passphraseError()).toBe('The new passphrases do not match.');

    component.confirmPassphrase.set('a longer secret');
    expect(component.passphraseError()).toBeNull();
  });

  it('does not send the change while the fields are invalid', async () => {
    const component = await ready();
    component.startPassphrase();
    component.currentPassphrase.set('password123');
    component.newPassphrase.set('short');

    await component.savePassphrase();

    expect(passphrases).toEqual([]);
  });

  it('changes the passphrase and reports that other devices were signed out', async () => {
    const component = await ready();
    component.startPassphrase();
    component.currentPassphrase.set('password123');
    component.newPassphrase.set('a longer secret');
    component.confirmPassphrase.set('a longer secret');

    await component.savePassphrase();

    expect(passphrases).toEqual([{ current: 'password123', next: 'a longer secret' }]);
    expect(component.changingPassphrase()).toBe(false);
    expect(toasts[0].message).toContain('signed out');
  });

  it('keeps the fields open when the change is rejected', async () => {
    const component = await ready();
    passphraseResult = false;
    component.startPassphrase();
    component.currentPassphrase.set('wrong');
    component.newPassphrase.set('a longer secret');
    component.confirmPassphrase.set('a longer secret');

    await component.savePassphrase();

    expect(component.changingPassphrase()).toBe(true);
    expect(toasts[0].type).toBe('error');
  });

  it('formats the data size in readable units', async () => {
    expect((await ready(install({ data_bytes: 512 }))).dataSize()).toBe('512 bytes');
    expect((await ready(install({ data_bytes: 2048 }))).dataSize()).toBe('2 KB');
    expect((await ready(install({ data_bytes: 2_306_867 }))).dataSize()).toBe('2.3 MB');
    expect((await ready(null)).dataSize()).toBe('—');
  });

  it('shows when the data last changed, or that it has not changed', async () => {
    expect((await ready()).lastChanged()).toContain('2026');
    expect((await ready(install({ data_changed_at: null }))).lastChanged()).toBe('no changes yet');
    expect((await ready(null)).lastChanged()).toBe('—');
  });

  it('shows an error when the server details fail to load', async () => {
    await ready(null);
    fixture.detectChanges();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.banner.warn')?.textContent,
    ).toContain('Could not load the server details.');
  });

  it('shows no server error once the details load', async () => {
    await ready();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'Could not load the server details.',
    );
  });

  it('asks for the passphrase before downloading or restoring a backup', async () => {
    const component = await ready();
    component.backupPassphrase.set('');
    component.selectedBackup.set({ name: 'backup.json', bytes: 2048, backup: backup() });

    await component.downloadBackup();
    await component.restoreBackup();

    expect(component.canRestore()).toBe(false);
    expect(exportedWith).toEqual([]);
    expect(restores).toEqual([]);
  });

  it('sends the passphrase with the export and clears it afterwards', async () => {
    const component = await ready();
    exportResult = backup();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    await component.downloadBackup();

    expect(exportedWith).toEqual(['password123']);
    expect(component.backupPassphrase()).toBe('');
  });

  it('shows an error when the backup export fails', async () => {
    const component = await ready();
    exportResult = null;

    await component.downloadBackup();

    expect(toasts[0]).toEqual({ message: 'Could not create the backup.', type: 'error' });
  });

  it('warns when the backup has a different version or schema', async () => {
    const component = await ready();
    component.selectedBackup.set({ name: 'backup.json', bytes: 2048, backup: backup() });
    expect(component.versionChanged()).toBe(false);
    expect(component.versionWarning()).toBeNull();

    component.selectedBackup.set({
      name: 'backup.json',
      bytes: 2048,
      backup: backup({ app_version: '0.2.0' }),
    });
    expect(component.versionChanged()).toBe(true);
    expect(component.versionWarning()).toContain('may fail if the database has changed');
    expect(component.versionWarning()).not.toContain('_');

    component.selectedBackup.set({
      name: 'backup.json',
      bytes: 2048,
      backup: backup({ migration: '0001_initial' }),
    });
    expect(component.versionChanged()).toBe(true);
    expect(component.versionWarning()).toContain('database version 0001');
  });

  it('does not restore a backup from another version until the change is accepted', async () => {
    const component = await ready();
    component.selectedBackup.set({
      name: 'backup.json',
      bytes: 2048,
      backup: backup({ app_version: '0.2.0' }),
    });
    expect(component.canRestore()).toBe(false);

    await component.restoreBackup();

    expect(restores).toEqual([]);
  });

  it('does not accept a version change when the versions match', async () => {
    const component = await ready();
    component.selectedBackup.set({ name: 'backup.json', bytes: 2048, backup: backup() });

    await component.restoreBackup();

    expect(restores).toEqual([{ backup: backup(), accept: false, passphrase: 'password123' }]);
  });

  it('restores the backup once the version change is accepted', async () => {
    const component = await ready();
    component.selectedBackup.set({
      name: 'backup.json',
      bytes: 2048,
      backup: backup({ app_version: '0.2.0' }),
    });
    component.versionAccepted.set(true);

    await component.restoreBackup();

    expect(restores).toEqual([
      { backup: backup({ app_version: '0.2.0' }), accept: true, passphrase: 'password123' },
    ]);
    expect(component.backupPassphrase()).toBe('');
    expect(component.selectedBackup()).toBeNull();
    expect(toasts[0].message).toContain('Sign in with the passphrase');
    expect(navigations).toEqual([['/login']]);
  });

  it('keeps the selected backup when the restore fails', async () => {
    const component = await ready();
    restoreResult = null;
    component.selectedBackup.set({ name: 'backup.json', bytes: 2048, backup: backup() });

    await component.restoreBackup();

    expect(component.selectedBackup()).not.toBeNull();
    expect(toasts[0].type).toBe('error');
  });

  it('summarises the selected backup', async () => {
    const component = await ready();
    component.selectedBackup.set({ name: 'backup.json', bytes: 2048, backup: backup() });

    expect(component.selectedBackupSummary()).toContain('backup.json');
    expect(component.selectedBackupSummary()).toContain('2 KB');
    expect(component.selectedBackupRowCount()).toBe('0 rows across 2 tables');
    expect(component.selectedBackupOrigin()).toBe(
      'Created by Setout 0.4.0 with database version 0003',
    );
  });

  it('counts the rows the backup holds, not the counts it lists', async () => {
    const component = await ready();
    component.selectedBackup.set({
      name: 'backup.json',
      bytes: 2048,
      backup: backup({
        row_counts: { project: 2 },
        tables: { project: [{ id: 'a' }, { id: 'b' }] },
      }),
    });
    expect(component.selectedBackupRowCount()).toBe('2 rows across 1 table');
    expect(component.countMismatch()).toBeNull();

    component.selectedBackup.set({
      name: 'backup.json',
      bytes: 2048,
      backup: backup({ row_counts: { project: 2 }, tables: { project: [{ id: 'a' }] } }),
    });
    expect(component.countMismatch()).toContain('lists 2 rows but contains 1');
  });

  it('renders both backup buttons compact and opens the file picker', async () => {
    const component = await ready();
    const element = fixture.nativeElement as HTMLElement;
    const buttons = element.querySelectorAll('.backup .actions app-button .btn');
    expect(buttons.length).toBe(2);
    expect([...buttons].map((b) => b.className.includes('btn-compact'))).toEqual([true, true]);

    const input = element.querySelector<HTMLInputElement>('input[type="file"]');
    let opened = 0;
    input!.click = () => void (opened += 1);
    component.chooseFile();
    expect(opened).toBe(1);
  });

  it('clears the selected backup when the restore is cancelled', async () => {
    const component = await ready();
    component.selectedBackup.set({ name: 'backup.json', bytes: 2048, backup: backup() });

    component.cancelRestore();

    expect(component.selectedBackup()).toBeNull();
    expect(restores).toEqual([]);
  });

  it('offers every known currency as the default currency', () => {
    const component = render();

    expect(component.currencyChips().map((chip) => chip.value)).toEqual(['NGN', 'USD']);
    expect(component.currencyChips()[0].label).toBe('NGN Nigerian naira');
    expect(component.defaultCurrency()).toBe('');
    expect(component.currencyNote()).toContain('Choose the currency Home totals use');
  });

  it('offers the currencies projects use as segments, plus the saved one', async () => {
    homeSummary = {
      currencies: [{ currency_code: 'NGN', currency_exponent: 2, project_count: 2 }],
      currency_code: 'NGN',
    };
    const component = render(install(), 'Could not save the account name.', 'USD');
    await new Promise((resolve) => setTimeout(resolve));

    expect(component.currencyOptions().map((option) => option.value)).toEqual(['NGN', 'USD']);
    expect(component.defaultCurrency()).toBe('USD');
    expect(component.showPicker()).toBe(false);

    component.otherCurrency.set(true);
    expect(component.showPicker()).toBe(true);
  });

  it('marks the currency Home falls back to while none is saved', async () => {
    homeSummary = {
      currencies: [{ currency_code: 'NGN', currency_exponent: 2, project_count: 1 }],
      currency_code: 'NGN',
    };
    const component = render();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    expect(component.defaultCurrency()).toBe('NGN');
    expect(component.currencyNote()).toContain('Home totals use this currency');
    const segment = (fixture.nativeElement as HTMLElement).querySelector(
      '[aria-label="Home Currency"] [aria-checked="true"]',
    );
    expect(segment?.textContent?.trim()).toBe('NGN');
  });

  it('saves the selected default currency and confirms it', async () => {
    const component = render();

    await component.selectDefaultCurrency('USD');

    expect(defaultCurrencies).toEqual(['USD']);
    expect(toasts.at(-1)).toEqual({ message: 'Home shows USD.', type: 'info' });
  });

  it('describes the default currency once one is set', () => {
    const component = render(install(), 'Could not save the account name.', 'NGN');

    expect(component.defaultCurrency()).toBe('NGN');
    expect(component.currencyNote()).toContain('Home totals use this currency');
  });

  it('shows an error when the default currency fails to save', async () => {
    const component = render();
    defaultCurrencyResult = false;

    await component.selectDefaultCurrency('USD');

    expect(toasts.at(-1)?.type).toBe('error');
  });

  it('signs out of this device and returns to sign in', async () => {
    const component = render();

    await component.signOut();

    expect(navigations).toEqual([['/login']]);
  });

  it('stays on Settings and reports an error when sign out fails', async () => {
    const component = render();
    logoutResult = false;

    await component.signOut();

    expect(navigations).toEqual([]);
    expect(toasts.at(-1)?.type).toBe('error');
  });

  it('shows the version and host above the title', () => {
    const component = render();
    expect(component.eyebrow()).toContain('Setout 0.4.0 · self-hosted at');
  });

  it('offers the appearance choices as a radio group', () => {
    render();
    const radios = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '[aria-labelledby="settings-appearance"] [role="radio"]',
      ),
    ];
    expect(radios.map((radio) => radio.textContent?.trim())).toEqual([
      'Light',
      'Dark',
      'Match System',
    ]);
    expect(radios[2].getAttribute('aria-checked')).toBe('true');

    radios[1].click();
    expect(appearances).toEqual(['dark']);
  });

  it('accepts a version change with a switch', async () => {
    const component = await ready();
    component.selectedBackup.set({
      name: 'backup.json',
      bytes: 2048,
      backup: backup({ app_version: '0.2.0' }),
    });
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('input[type="checkbox"]')).toBeNull();
    element.querySelector<HTMLButtonElement>('[role="switch"]')!.click();

    expect(component.versionAccepted()).toBe(true);
    expect(component.canRestore()).toBe(true);
  });

  it('labels the last change, or says there has been none', async () => {
    expect((await ready()).lastChangedLabel()).toMatch(/^Last changed /);
    expect((await ready(install({ data_changed_at: null }))).lastChangedLabel()).toBe(
      'No changes yet',
    );
  });
});
