import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Api, getHomeSummary, type Backup, type CurrencyChoice } from '@setout/api-client';
import { AuthService } from '../auth/auth.service';
import { formatStampDay, isoDay, parseTimestamp } from '../shared/dates';
import { ProjectService } from '../projects/project.service';
import { ThemeService, type ThemeChoice } from '../theme.service';
import { ToastService } from '../toast.service';
import { ButtonComponent } from '../ui/button.component';
import { Chip, ChipGroupComponent } from '../ui/chip-group.component';
import { fileSize } from '../ui/file-size';
import { ToggleComponent } from '../ui/toggle.component';
import { TopbarComponent } from '../ui/topbar.component';
import { InstallService } from './install.service';
import { Segment, SegmentedComponent } from './segmented.component';

@Component({
  selector: 'app-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    ChipGroupComponent,
    SegmentedComponent,
    ToggleComponent,
    TopbarComponent,
  ],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  readonly installService = inject(InstallService);
  readonly projects = inject(ProjectService);
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly notSet = '—';
  readonly host = location.hostname;

  readonly name = signal('');
  readonly savingName = signal(false);

  readonly changingPassphrase = signal(false);
  readonly currentPassphrase = signal('');
  readonly backupPassphrase = signal('');
  readonly newPassphrase = signal('');
  readonly confirmPassphrase = signal('');
  readonly savingPassphrase = signal(false);

  readonly savingCurrency = signal(false);
  readonly otherCurrency = signal(false);
  private readonly inUse = signal<CurrencyChoice[]>([]);
  private readonly homeCode = signal<string | null>(null);

  readonly selectedBackup = signal<{ name: string; bytes: number; backup: Backup } | null>(null);
  readonly versionAccepted = signal(false);
  readonly readingFile = signal(false);

  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('file');

  readonly appearanceOptions: Segment[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'Match System' },
  ];

  readonly appearanceNote = computed(() => {
    if (this.theme.followsSystem()) {
      const current = this.theme.theme() === 'dark' ? 'Dark' : 'Light';
      return `Follows your device setting. ${current} now.`;
    }
    return 'Saved on this device.';
  });

  readonly eyebrow = computed(() => {
    const version = this.installService.install()?.version;
    return version
      ? `Setout ${version} · self-hosted at ${this.host}`
      : `Self-hosted at ${this.host}`;
  });

  readonly versionChanged = computed(() => {
    const selected = this.selectedBackup();
    const installed = this.installService.install();
    if (!selected || !installed) {
      return false;
    }
    return (
      selected.backup.app_version !== installed.version ||
      selected.backup.migration !== installed.migration
    );
  });

  readonly canRestore = computed(
    () => this.backupPassphrase().length > 0 && (!this.versionChanged() || this.versionAccepted()),
  );

  readonly countMismatch = computed(() => {
    const backup = this.selectedBackup()?.backup;
    if (!backup) {
      return null;
    }
    const listed = this.total(Object.values(backup.row_counts));
    const found = this.total(Object.values(backup.tables).map((rows) => rows.length));
    if (listed === found) {
      return null;
    }
    return `The file lists ${listed} rows but contains ${found}. It looks incomplete, so the restore will be rejected.`;
  });

  readonly versionWarning = computed(() => {
    const selected = this.selectedBackup();
    const installed = this.installService.install();
    if (!selected || !installed || !this.versionChanged()) {
      return null;
    }
    return (
      `This backup was created by Setout ${selected.backup.app_version} with database version ` +
      `${databaseVersion(selected.backup.migration)}. This server runs ${installed.version} with ` +
      `database version ${databaseVersion(installed.migration)}. Restoring may fail if the ` +
      'database has changed. ' +
      'No data is changed unless every row is restored.'
    );
  });

  readonly nameChanged = computed(() => {
    const current = this.auth.user()?.name ?? '';
    return this.name().trim() !== current && this.name().trim().length > 0;
  });

  readonly passphraseError = computed(() => {
    if (!this.currentPassphrase()) {
      return 'Enter the current passphrase.';
    }
    if (this.newPassphrase().length < 8) {
      return 'The new passphrase must be at least eight characters.';
    }
    if (this.newPassphrase() !== this.confirmPassphrase()) {
      return 'The new passphrases do not match.';
    }
    return null;
  });

  readonly savedCurrency = computed(() => this.auth.user()?.base_currency ?? '');

  // Home falls back to the first currency in use until one is saved.
  readonly defaultCurrency = computed(() => this.savedCurrency() || this.homeCode() || '');

  readonly currencyChips = computed<Chip[]>(() =>
    this.projects.currencies().map((currency) => ({
      value: currency.code,
      label: `${currency.code} ${currency.name}`,
    })),
  );

  // Segments list the currencies projects use, plus the saved one if no project uses it.
  readonly currencyOptions = computed<Segment[]>(() => {
    const codes = this.inUse().map((choice) => choice.currency_code);
    const saved = this.savedCurrency();
    if (saved && !codes.includes(saved)) {
      codes.push(saved);
    }
    return codes.map((code) => ({ value: code, label: code }));
  });

  readonly showPicker = computed(() => this.otherCurrency() || !this.currencyOptions().length);

  readonly currencyNote = computed(() =>
    this.defaultCurrency()
      ? 'Home totals use this currency. Amounts in other currencies are listed separately, never converted.'
      : 'Choose the currency Home totals use. Amounts in other currencies are listed separately, never converted.',
  );

  constructor() {
    queueMicrotask(() => {
      this.name.set(this.auth.user()?.name ?? '');
      void this.installService.load();
      void this.projects.loadCurrencies();
      void this.loadCurrenciesInUse();
    });
  }

  private async loadCurrenciesInUse(): Promise<void> {
    try {
      const summary = await this.api.invoke(getHomeSummary, {});
      this.inUse.set(summary.currencies);
      this.homeCode.set(summary.currency_code);
    } catch {
      this.inUse.set([]);
    }
  }

  async selectDefaultCurrency(code: string): Promise<void> {
    this.savingCurrency.set(true);
    const done = await this.auth.setBaseCurrency(code);
    this.savingCurrency.set(false);
    if (done) {
      this.otherCurrency.set(false);
    }
    this.toast.show(
      done ? `Home shows ${code}.` : (this.auth.error() ?? 'Could not save the default currency.'),
      done ? 'info' : 'error',
    );
  }

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  selectAppearance(choice: string): void {
    this.theme.choose(choice as ThemeChoice);
  }

  dataSize(): string {
    const size = this.installService.install()?.data_bytes;
    return size === undefined ? this.notSet : this.formatBytes(size);
  }

  lastChanged(): string {
    const installed = this.installService.install();
    if (!installed) {
      return this.notSet;
    }
    if (!installed.data_changed_at) {
      return 'no changes yet';
    }
    return relativeDay(installed.data_changed_at);
  }

  lastChangedLabel(): string {
    const installed = this.installService.install();
    if (installed && !installed.data_changed_at) {
      return 'No changes yet';
    }
    return `Last changed ${this.lastChanged()}`;
  }

  async signOut(): Promise<void> {
    if (await this.auth.logout()) {
      await this.router.navigate(['/login']);
    } else {
      this.toast.show('Could not sign out. Try again.', 'error');
    }
  }

  async saveName(): Promise<void> {
    this.savingName.set(true);
    const done = await this.auth.rename(this.name().trim());
    this.savingName.set(false);
    if (!done) {
      this.toast.show(this.auth.error() ?? 'Could not save the account name.', 'error');
      return;
    }
    this.toast.show('Account name saved.');
  }

  startPassphrase(): void {
    this.changingPassphrase.set(true);
    this.currentPassphrase.set('');
    this.newPassphrase.set('');
    this.confirmPassphrase.set('');
  }

  cancelPassphrase(): void {
    this.changingPassphrase.set(false);
  }

  async savePassphrase(): Promise<void> {
    if (this.passphraseError()) {
      return;
    }
    this.savingPassphrase.set(true);
    const done = await this.auth.changePassphrase(this.currentPassphrase(), this.newPassphrase());
    this.savingPassphrase.set(false);
    if (!done) {
      this.toast.show(this.auth.error() ?? 'Could not change the passphrase.', 'error');
      return;
    }
    this.changingPassphrase.set(false);
    this.toast.show('Passphrase changed. All other devices have been signed out.');
  }

  async downloadBackup(): Promise<void> {
    if (!this.backupPassphrase()) {
      return;
    }
    const backup = await this.installService.export(this.backupPassphrase());
    if (!backup) {
      this.toast.show(this.installService.error() ?? 'Could not create the backup.', 'error');
      return;
    }
    this.backupPassphrase.set('');
    this.downloadFile(JSON.stringify(backup, null, 2), this.backupFileName(backup));
    this.toast.show('Backup downloaded. Store it on a different machine as well.');
  }

  chooseFile(): void {
    this.fileInput()?.nativeElement.click();
  }

  async readSelectedFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.readingFile.set(true);
    try {
      const backup = JSON.parse(await file.text()) as Backup;
      if (typeof backup?.format !== 'number' || !backup?.tables) {
        this.toast.show('This file is not a Setout backup.', 'error');
        return;
      }
      this.versionAccepted.set(false);
      this.selectedBackup.set({ name: file.name, bytes: file.size, backup });
    } catch {
      this.toast.show('Could not read the file as a Setout backup.', 'error');
    } finally {
      this.readingFile.set(false);
    }
  }

  cancelRestore(): void {
    this.selectedBackup.set(null);
    this.versionAccepted.set(false);
  }

  selectedBackupSummary(): string {
    const selected = this.selectedBackup();
    if (!selected) {
      return '';
    }
    return `${selected.name} · ${this.formatBytes(selected.bytes)} · created ${this.formatDate(selected.backup.exported_at)}`;
  }

  selectedBackupRowCount(): string {
    const tables = this.selectedBackup()?.backup.tables ?? {};
    const total = this.total(Object.values(tables).map((rows) => rows.length));
    const count = Object.keys(tables).length;
    return `${total} ${total === 1 ? 'row' : 'rows'} across ${count} ${count === 1 ? 'table' : 'tables'}`;
  }

  selectedBackupOrigin(): string {
    const backup = this.selectedBackup()?.backup;
    if (!backup) {
      return '';
    }
    return `Created by Setout ${backup.app_version} with database version ${databaseVersion(backup.migration)}`;
  }

  async restoreBackup(): Promise<void> {
    const selected = this.selectedBackup();
    if (!selected || !this.canRestore()) {
      return;
    }
    const done = await this.installService.restore(
      selected.backup,
      this.versionChanged() && this.versionAccepted(),
      this.backupPassphrase(),
    );
    if (!done) {
      this.toast.show(this.installService.error() ?? 'Could not restore the backup.', 'error');
      return;
    }
    this.selectedBackup.set(null);
    this.versionAccepted.set(false);
    this.backupPassphrase.set('');
    this.toast.show('Data restored. Sign in with the passphrase from the backup.');
    await this.auth.checkStatus();
    await this.router.navigate(['/login']);
    window.location.reload();
  }

  private downloadFile(body: string, name: string): void {
    const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  private total(counts: number[]): number {
    return counts.reduce((sum, count) => sum + count, 0);
  }

  private backupFileName(backup: Backup): string {
    const stamp = backup.exported_at.replace(/[-:]/g, '').slice(0, 15);
    return `setout-${stamp}Z-v${backup.app_version}.json`;
  }

  private formatBytes(size: number): string {
    return fileSize(size);
  }

  private formatDate(at: string): string {
    return formatStampDay(at);
  }
}

/** A timestamp as 'today', 'yesterday' or its calendar day. */
function relativeDay(at: string): string {
  const stamp = parseTimestamp(at);
  const day = `${stamp.getFullYear()}-${`${stamp.getMonth() + 1}`.padStart(2, '0')}-${`${stamp.getDate()}`.padStart(2, '0')}`;
  if (day === isoDay()) {
    return 'today';
  }
  if (day === isoDay(1)) {
    return 'yesterday';
  }
  return formatStampDay(at);
}

/** Migration names such as 0003_agreements_and_advances read as version 0003. */
function databaseVersion(migration: string | null | undefined): string {
  return migration?.split('_')[0] || 'unknown';
}
