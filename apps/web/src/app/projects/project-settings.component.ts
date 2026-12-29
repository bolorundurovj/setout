import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { ProjectRead, ProjectStatus, CategoryRead } from '@setout/api-client';
import { AttachmentParent } from '../attachments/attachment.service';
import { AttachmentsComponent } from '../attachments/attachments.component';
import { BudgetService } from '../budget/budget.service';
import { currencyFormat } from '../budget/currency-format';
import { detailOf } from '../api-error';
import { ImportService } from '../import/import.service';
import { ToastService } from '../toast.service';
import { ButtonComponent } from '../ui/button.component';
import { IconComponent } from '../ui/icon.component';
import { OptionPickerComponent, type Option } from '../ui/option-picker.component';
import { ToggleComponent } from '../ui/toggle.component';
import { LandService } from '../lands/land.service';
import { locationLabel } from '../lands/land-labels';
import { EXPORT_OPTIONS, ProjectExportService, type ExportKind } from './project-export.service';
import { ProjectService } from './project.service';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';

interface StatusChoice {
  value: ProjectStatus;
  name: string;
}

@Component({
  selector: 'app-project-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DeleteConfirmDirective,
    AttachmentsComponent,
    ButtonComponent,
    IconComponent,
    OptionPickerComponent,
    RouterLink,
    ToggleComponent,
  ],
  templateUrl: './project-settings.component.html',
  styleUrl: './project-settings.component.scss',
})
export class ProjectSettingsComponent {
  readonly project = input.required<ProjectRead>();
  readonly attachmentParent = computed<AttachmentParent>(() => ({
    attachedTo: 'project',
    id: this.project().id,
    projectId: this.project().id,
  }));

  readonly changed = output<void>();

  readonly projects = inject(ProjectService);
  private readonly router = inject(Router);
  private readonly importer = inject(ImportService);
  readonly budget = inject(BudgetService);
  readonly lands = inject(LandService);
  private readonly toast = inject(ToastService);
  private readonly exports = inject(ProjectExportService);

  readonly exportOptions = EXPORT_OPTIONS;

  readonly name = signal('');
  readonly status = signal<ProjectStatus>('active');
  readonly notes = signal('');
  readonly landId = signal('');
  readonly saving = signal(false);
  readonly savingStatus = signal(false);
  readonly projectAction = signal<'delete' | null>(null);
  readonly projectDeleteText = signal('');

  readonly renaming = signal<string | null>(null);
  readonly newName = signal('');
  readonly includeArchived = signal(false);
  readonly deleteError = signal<string | null>(null);
  readonly pendingDelete = signal<string | null>(null);
  readonly deleteConfirmationText = signal('');

  readonly statuses: StatusChoice[] = [
    { value: 'active', name: 'Active' },
    { value: 'on_hold', name: 'On Hold' },
    { value: 'completed', name: 'Completed' },
    { value: 'closed', name: 'Closed' },
  ];

  readonly currencyFormat = computed(() =>
    currencyFormat(this.project().currency_code, this.project().currency_exponent),
  );

  readonly currencyName = computed(() => {
    const code = this.project().currency_code;
    const found = this.projects.currencies().find((currency) => currency.code === code);
    return found ? `${code} · ${found.name}` : code;
  });

  readonly archived = computed(() => this.project().archived_at !== null);

  readonly sampleUrl = computed(() => this.importer.templateUrl('example'));

  readonly dirty = computed(() => {
    const project = this.project();
    return (
      this.name().trim() !== project.name ||
      this.notes() !== (project.notes ?? '') ||
      this.landId() !== (project.land_id ?? '')
    );
  });

  readonly canSave = computed(
    () => this.dirty() && this.name().trim().length > 0 && !this.archived(),
  );

  readonly selectedLand = computed<Option | null>(() => {
    const project = this.project();
    return project.land_id && project.land_id === this.landId()
      ? { value: project.land_id, label: project.land_name ?? project.land_id }
      : null;
  });

  readonly landOptions = computed<Option[]>(() => [
    { value: '', label: 'No land record' },
    ...this.lands
      .choices()
      .map((land) => ({ value: land.id, label: land.name, detail: locationLabel(land) })),
  ]);

  constructor() {
    queueMicrotask(() => {
      const project = this.project();
      this.name.set(project.name);
      this.status.set(project.status);
      this.notes.set(project.notes ?? '');
      this.landId.set(project.land_id ?? '');
      void this.budget.load(project.id);
      void this.lands.loadChoices();
      void this.projects.loadCurrencies();
    });
  }

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
  }

  setStatus(event: Event): void {
    void this.saveStatus(this.inputValue(event) as ProjectStatus);
  }

  async saveStatus(status: ProjectStatus, message?: string): Promise<void> {
    const previous = this.project().status;
    this.status.set(status);
    this.savingStatus.set(true);
    const saved = await this.projects.update(this.project().id, { status });
    this.savingStatus.set(false);
    if (!saved) {
      this.status.set(previous);
      this.toast.show(this.projects.error() ?? 'Could not save the project.', 'error');
      return;
    }
    this.projectAction.set(null);
    this.changed.emit();
    const name = this.statuses.find((choice) => choice.value === status)?.name ?? status;
    this.toast.show(message ?? `Status set to ${name}.`);
  }

  reopen(): Promise<void> {
    return this.saveStatus('active', 'Project reopened.');
  }

  async save(): Promise<void> {
    this.saving.set(true);
    const saved = await this.projects.update(this.project().id, {
      name: this.name().trim(),
      status: this.status(),
      land_id: this.landId() || null,
      notes: this.notes().trim() || null,
    });
    this.saving.set(false);
    if (!saved) {
      this.toast.show(this.projects.error() ?? 'Could not save the project.', 'error');
      return;
    }
    this.changed.emit();
    this.toast.show('Project saved.');
  }

  countLabel(category: CategoryRead): string {
    if (!category.expense_count) {
      return 'no expenses';
    }
    return `${category.expense_count} ${category.expense_count === 1 ? 'expense' : 'expenses'}`;
  }

  canArchive(category: CategoryRead): boolean {
    return category.expense_count === 0;
  }

  startRename(category: CategoryRead): void {
    this.renaming.set(category.id);
    this.newName.set(category.name);
  }

  cancelRename(): void {
    this.renaming.set(null);
    this.newName.set('');
  }

  async rename(category: CategoryRead): Promise<void> {
    const name = this.newName().trim();
    if (!name || name === category.name) {
      this.cancelRename();
      return;
    }
    const done = await this.budget.renameCategory(this.project().id, category.id, name);
    this.cancelRename();
    this.toast.show(
      done ? `Renamed to ${name}.` : (this.budget.error() ?? 'Could not rename the category.'),
      done ? 'success' : 'error',
    );
  }

  download(kind: ExportKind): void {
    void this.exports.download(this.project().id, kind);
  }

  requestProjectAction(action: 'delete'): void {
    this.projectAction.set(action);
    this.projectDeleteText.set('');
  }

  cancelProjectAction(): void {
    this.projectAction.set(null);
    this.projectDeleteText.set('');
  }

  async archiveProject(): Promise<void> {
    const project = this.project();
    try {
      await this.projects.archive(project.id);
    } catch (e: unknown) {
      this.toast.show(detailOf(e) ?? 'Could not archive the project.', 'error');
      return;
    }
    this.projectAction.set(null);
    this.changed.emit();
    this.toast.show(`${project.name} archived.`, 'success', {
      detail: 'Show Archived on Projects to find it again.',
      action: { label: 'Undo', run: () => void this.restoreProject() },
    });
  }

  async restoreProject(): Promise<void> {
    const project = this.project();
    try {
      await this.projects.restore(project.id);
    } catch (e: unknown) {
      this.toast.show(detailOf(e) ?? 'Could not restore the project.', 'error');
      return;
    }
    this.changed.emit();
    this.toast.show(`${project.name} restored.`);
  }

  canDeleteProject(): boolean {
    return isDeleteConfirmed(this.projectDeleteText());
  }

  async deleteProject(): Promise<void> {
    if (!this.canDeleteProject()) {
      return;
    }
    try {
      await this.projects.delete(this.project().id);
    } catch (e: unknown) {
      this.toast.show(detailOf(e) ?? 'Could not delete the project.', 'error');
      return;
    }
    this.cancelProjectAction();
    this.toast.show('Project permanently deleted.');
    void this.router.navigate(['/projects']);
  }

  importWorkbook(): void {
    void this.router.navigate(['/import'], { queryParams: { project: this.project().id } });
  }

  async restore(category: CategoryRead): Promise<void> {
    const done = await this.budget.restoreCategory(
      this.project().id,
      category.id,
      this.includeArchived(),
    );
    this.toast.show(
      done
        ? `${category.name} restored.`
        : (this.budget.error() ?? 'Could not restore the category.'),
      done ? 'success' : 'error',
    );
  }

  requestDelete(id: string): void {
    this.deleteError.set(null);
    this.pendingDelete.set(id);
    this.deleteConfirmationText.set('');
  }

  cancelDelete(): void {
    this.pendingDelete.set(null);
    this.deleteConfirmationText.set('');
  }

  canConfirmDelete(): boolean {
    return isDeleteConfirmed(this.deleteConfirmationText());
  }

  async deletePermanently(category: CategoryRead): Promise<void> {
    if (!this.canConfirmDelete()) {
      return;
    }
    const done = await this.budget.deleteCategory(
      this.project().id,
      category.id,
      this.includeArchived(),
    );
    if (done) {
      this.cancelDelete();
    } else {
      this.deleteError.set(this.budget.error() ?? 'Could not delete the category.');
    }
    this.toast.show(
      done
        ? `${category.name} deleted permanently.`
        : (this.budget.error() ?? 'Could not delete the category.'),
      done ? 'success' : 'error',
    );
  }

  async setIncludeArchived(on: boolean): Promise<void> {
    this.includeArchived.set(on);
    this.renaming.set(null);
    await this.budget.load(this.project().id, on);
  }

  async archive(category: CategoryRead): Promise<void> {
    if (!this.canArchive(category)) {
      this.toast.show(
        `${category.name} has ${this.countLabel(category)}, so it can only be renamed.`,
        'info',
        {
          detail: 'Move its expenses to another category to archive it.',
        },
      );
      return;
    }
    this.renaming.set(null);
    const done = await this.budget.archiveCategory(
      this.project().id,
      category.id,
      this.includeArchived(),
    );
    if (!done) {
      this.toast.show(this.budget.error() ?? 'Could not archive the category.', 'error');
      return;
    }
    this.toast.show(`${category.name} archived.`, 'success', {
      action: { label: 'Undo', run: () => void this.restore(category) },
    });
  }
}
