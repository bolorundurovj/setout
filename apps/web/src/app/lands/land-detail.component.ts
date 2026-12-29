import { formatMoney, formatNumber } from '../budget/money';
import { ChangeHistoryComponent } from '../changes/change-history.component';
import { formatDay } from '../shared/dates';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  type ElementRef,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import type { LandDocumentKind, LandDocumentRead, LandRead, ProjectRead } from '@setout/api-client';
import { ButtonComponent } from '../ui/button.component';
import { ChipGroupComponent, type Chip } from '../ui/chip-group.component';
import { ToastService } from '../toast.service';
import { LandService } from './land.service';
import { LandValuationsComponent } from './land-valuations.component';
import { LandMapComponent, type LandPoint } from './land-map.component';
import type { RequestStatus } from '../ui/request-status';
import { IconComponent } from '../ui/icon.component';
import type { Tab } from '../ui/tabs.component';
import { TopbarComponent } from '../ui/topbar.component';
import { LandMapSwitchComponent } from './land-map-switch.component';
import { ToggleComponent } from '../ui/toggle.component';
import { formatAreaIn, pointInRing, ringOf } from './land-geo';
import {
  DOCUMENT_KINDS,
  PROMPTED_KINDS,
  changeSincePurchase,
  fileBadge,
  fullAddressLabel,
  kindName,
  statedAreaLabel,
  unitName,
  valuationLabel,
} from './land-labels';
import { DeleteConfirmDirective, isDeleteConfirmed } from '../ui/delete-confirm.directive';
import { fileSize } from '../ui/file-size';

const PROJECT_STATUS: Record<string, string> = {
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
  closed: 'Closed',
};

@Component({
  selector: 'app-land-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    ChangeHistoryComponent,
    ChipGroupComponent,
    DeleteConfirmDirective,
    IconComponent,
    LandMapComponent,
    LandMapSwitchComponent,
    LandValuationsComponent,
    RouterLink,
    ToggleComponent,
    TopbarComponent,
  ],
  templateUrl: './land-detail.component.html',
  styleUrl: './land-detail.component.scss',
})
export class LandDetailComponent {
  readonly lands = inject(LandService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly title = inject(Title);
  private readonly filePicker = viewChild<ElementRef<HTMLInputElement>>('picker');

  readonly id = input.required<string>();

  readonly land = signal<LandRead | null>(null);
  readonly documents = signal<LandDocumentRead[]>([]);
  readonly documentsStatus = signal<RequestStatus>('idle');
  readonly loading = signal(true);
  readonly pendingDelete = signal(false);
  readonly deleteConfirmationText = signal('');
  readonly kind = signal<LandDocumentKind>('certificate_of_occupancy');
  readonly notes = signal('');
  readonly lastArchived = signal<LandDocumentRead | null>(null);
  readonly showArchivedDocuments = signal(false);
  readonly pendingDeleteDocument = signal<string | null>(null);
  readonly deleteDocumentText = signal('');
  readonly editing = signal<string | null>(null);
  readonly editNotes = signal('');
  readonly editKind = signal<LandDocumentKind>('other');

  readonly notSet = '—';

  readonly mapTab = signal<'pin' | 'boundary'>('boundary');

  /** Project summaries by id, for the spending shown beside each project on the land. */
  readonly projectSummaries = signal<ReadonlyMap<string, ProjectRead>>(new Map());

  readonly kindChips: Chip[] = DOCUMENT_KINDS.map((value) => ({ value, label: kindName(value) }));

  readonly missing = computed(() => this.land()?.missing_kinds.map(kindName) ?? []);

  /** Kinds with no active document, offered as one-tap upload prompts. */
  readonly missingChips = computed(() => {
    const present = new Set(
      this.documents()
        .filter((document) => !document.archived_at)
        .map((document) => document.kind),
    );
    return PROMPTED_KINDS.filter((kind) => !present.has(kind)).map((value) => ({
      value,
      label: kindName(value),
    }));
  });

  readonly historyTarget = computed(() => ({ entity: 'land', id: this.id() }));

  readonly dragging = signal(false);

  constructor() {
    effect(() => {
      this.id();
      void this.load();
    });
    effect(() => {
      const land = this.land();
      if (land) {
        this.title.setTitle(`${land.name} · Setout`);
      }
    });
  }

  async load(): Promise<void> {
    const [land, documents, projects] = await Promise.all([
      this.lands.get(this.id()),
      this.lands.documents(this.id(), this.showArchivedDocuments()),
      this.lands.projects(this.id()),
    ]);
    this.land.set(land);
    this.projectSummaries.set(new Map(projects.map((project) => [project.id, project])));
    this.documentsStatus.set(documents ? 'ready' : 'error');
    this.documents.set(documents ?? []);
    this.loading.set(false);
  }

  addressLine(land: LandRead): string {
    return fullAddressLabel(land);
  }

  purchaseDate(land: LandRead): string {
    return land.purchased_on ? formatDay(land.purchased_on) : this.notSet;
  }

  changeSincePurchase(land: LandRead): string {
    return changeSincePurchase(land) || this.notSet;
  }

  projectStatus(status: string): string {
    return PROJECT_STATUS[status] ?? status;
  }

  projectLine(project: LandRead['projects'][number]): string {
    const parts = [this.projectStatus(project.status)];
    if (project.archived_at) {
      parts.push('Archived');
    }
    const summary = this.projectSummaries().get(project.id);
    if (summary) {
      const spent = formatMoney(
        summary.spent_amount,
        summary.currency_code,
        summary.currency_exponent,
      );
      parts.push(`${spent} spent`);
    }
    return parts.join(' · ');
  }

  badge(document: LandDocumentRead): string {
    return fileBadge(document.content_type, document.filename);
  }

  documentDetails(document: LandDocumentRead): string {
    return [this.kindLabel(document), document.notes, this.formatFileSize(document.byte_size)]
      .filter((part) => !!part)
      .join(' · ');
  }

  /** Starts an upload of a missing kind: the kind is preselected before the file picker opens. */
  uploadKind(kind: LandDocumentKind): void {
    this.kind.set(kind);
    this.chooseFile();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.pendingUpload.set(file);
    }
  }

  async setShowArchivedDocuments(on: boolean): Promise<void> {
    this.showArchivedDocuments.set(on);
    this.cancelDeleteDocument();
    const documents = await this.lands.documents(this.id(), on);
    this.documentsStatus.set(documents ? 'ready' : 'error');
    this.documents.set(documents ?? []);
  }

  async restoreDocument(document: LandDocumentRead): Promise<void> {
    await this.lands.restoreDocument(document.id);
    if (this.lastArchived()?.id === document.id) {
      this.lastArchived.set(null);
    }
    this.toast.show(`${document.filename} restored.`);
    await this.load();
  }

  requestDeleteDocument(id: string): void {
    this.pendingDeleteDocument.set(id);
    this.deleteDocumentText.set('');
  }

  cancelDeleteDocument(): void {
    this.pendingDeleteDocument.set(null);
    this.deleteDocumentText.set('');
  }

  canConfirmDeleteDocument(): boolean {
    return isDeleteConfirmed(this.deleteDocumentText());
  }

  async deleteDocumentPermanently(document: LandDocumentRead): Promise<void> {
    if (!this.canConfirmDeleteDocument()) {
      return;
    }
    await this.lands.deleteDocument(document.id);
    this.cancelDeleteDocument();
    this.toast.show(`${document.filename} deleted permanently.`);
    await this.load();
  }

  /** Empty when the geocoded address matches the entered address. */
  mapAddress(land: LandRead): string {
    const geocoded = (land.geocoded_address ?? '').trim();
    return geocoded && geocoded !== (land.address ?? '').trim() ? geocoded : '';
  }

  pinPoint(land: LandRead): LandPoint | null {
    return land.latitude !== null && land.longitude !== null
      ? { lat: Number(land.latitude), lon: Number(land.longitude) }
      : null;
  }

  hasMap(land: LandRead): boolean {
    return this.pinPoint(land) !== null || land.boundary !== null;
  }

  pinIsOutside(land: LandRead): boolean {
    const pin = this.pinPoint(land);
    const ring = ringOf(land.boundary);
    return pin !== null && ring.length >= 3 && !pointInRing([pin.lon, pin.lat], ring);
  }

  mapTabs(land: LandRead): Tab[] {
    if (this.pinPoint(land) === null || land.boundary === null) {
      return [];
    }
    return [
      { value: 'pin', label: 'Location Pin' },
      { value: 'boundary', label: 'Boundary' },
    ];
  }

  shownMap(land: LandRead): 'pin' | 'boundary' {
    if (this.pinPoint(land) === null) {
      return 'boundary';
    }
    if (land.boundary === null) {
      return 'pin';
    }
    return this.mapTab();
  }

  measuredArea(land: LandRead): string {
    const sqm = land.boundary_area_sqm;
    if (sqm === null || sqm === undefined) {
      return this.notSet;
    }
    const unit = land.size_unit && land.size_unit !== 'plot' ? land.size_unit : 'sqm';
    const value = formatAreaIn(sqm, unit) ?? '0';
    return `${formatNumber(value)} ${unitName(unit, value)}`;
  }

  /** Percentage difference between the measured and stated areas. */
  areaDifferencePercent(land: LandRead): number | null {
    const sqm = land.boundary_area_sqm;
    if (!sqm || !land.size_value || !land.size_unit || land.size_unit === 'plot') {
      return null;
    }
    const measured = Number(formatAreaIn(sqm, land.size_unit));
    const stated = Number(land.size_value);
    if (!stated || Number.isNaN(measured)) {
      return null;
    }
    return Math.round(Math.abs((measured - stated) / stated) * 100);
  }

  async useMeasuredArea(land: LandRead): Promise<void> {
    const sqm = land.boundary_area_sqm;
    if (!sqm) {
      return;
    }
    const unit = land.size_unit && land.size_unit !== 'plot' ? land.size_unit : 'sqm';
    const saved = await this.lands.edit(land.id, {
      size_value: formatAreaIn(sqm, unit),
      size_unit: unit,
    });
    if (!saved) {
      this.toast.show(this.lands.error() ?? 'Could not save the area.', 'error');
      return;
    }
    this.toast.show('Stated area updated from the boundary.');
    await this.load();
  }

  statedArea(land: LandRead): string {
    return statedAreaLabel(land) || this.notSet;
  }

  kindLabel(document: LandDocumentRead): string {
    return kindName(document.kind);
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  valuation(land: LandRead): string {
    return valuationLabel(land) || this.notSet;
  }

  startEdit(document: LandDocumentRead): void {
    this.editing.set(document.id);
    this.editNotes.set(document.notes ?? '');
    this.editKind.set(document.kind);
  }

  cancelEdit(): void {
    this.editing.set(null);
  }

  async saveEdit(document: LandDocumentRead): Promise<void> {
    const saved = await this.lands.editDocument(document.id, {
      kind: this.editKind(),
      notes: this.editNotes().trim() || null,
    });
    if (!saved) {
      this.toast.show(this.lands.error() ?? 'Could not save the document.', 'error');
      return;
    }
    this.editing.set(null);
    await this.load();
  }

  formatFileSize(size: number): string {
    return fileSize(size);
  }

  missingDocumentsLabel(): string {
    const missing = this.missing();
    if (missing.length === 0) {
      return 'All required documents are present.';
    }
    return `Missing: ${missing.join(', ')}.`;
  }

  chooseFile(): void {
    this.filePicker()?.nativeElement.click();
  }

  readonly pendingUpload = signal<File | null>(null);

  onPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.pendingUpload.set(file ?? null);
  }

  async uploadDocument(): Promise<void> {
    const file = this.pendingUpload();
    if (!file || this.lands.saving()) {
      return;
    }
    const saved = await this.lands.createDocument(
      this.id(),
      this.kind(),
      file,
      this.notes().trim(),
    );
    if (!saved) {
      this.toast.show(this.lands.error() ?? 'Could not upload the document.', 'error');
      return;
    }
    this.pendingUpload.set(null);
    this.notes.set('');
    this.toast.show(`${kindName(saved.kind)} uploaded.`);
    await this.load();
  }

  async archiveDocument(document: LandDocumentRead): Promise<void> {
    await this.lands.archiveDocument(document.id);
    this.lastArchived.set(document);
    await this.load();
    this.toast.show(`${document.filename} archived.`, 'success', {
      action: { label: 'Undo', run: () => void this.restoreLastArchived() },
    });
  }

  async restoreLastArchived(): Promise<void> {
    const archived = this.lastArchived();
    if (!archived) {
      return;
    }
    await this.lands.restoreDocument(archived.id);
    this.lastArchived.set(null);
    await this.load();
  }

  href(document: LandDocumentRead): string {
    return this.lands.documentUrl(document.id);
  }

  edit(): void {
    void this.router.navigate(['/lands', this.id(), 'edit']);
  }

  async archive(): Promise<void> {
    await this.lands.archive(this.id());
    await this.load();
    this.toast.show('Land record archived. Its documents are archived with it.', 'success', {
      action: { label: 'Undo', run: () => void this.restore() },
    });
  }

  async restore(): Promise<void> {
    await this.lands.restore(this.id());
    await this.load();
    this.toast.show('Land record restored.');
  }

  requestDelete(): void {
    this.pendingDelete.set(true);
    this.deleteConfirmationText.set('');
  }

  cancelDelete(): void {
    this.pendingDelete.set(false);
    this.deleteConfirmationText.set('');
  }

  canConfirmDelete(): boolean {
    return isDeleteConfirmed(this.deleteConfirmationText());
  }

  async deletePermanently(): Promise<void> {
    if (!this.canConfirmDelete()) {
      return;
    }
    await this.lands.delete(this.id());
    this.toast.show('Land record deleted permanently.');
    void this.router.navigate(['/lands']);
  }
}
