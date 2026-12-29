import { Injectable, inject, signal } from '@angular/core';
import {
  Api,
  GeocodedPlace,
  LandCreate,
  LandDocumentKind,
  LandDocumentRead,
  LandDocumentUpdate,
  LandRead,
  LandUpdate,
  LandValuationCreate,
  LandValuationRead,
  LandValuationUpdate,
  ProjectRead,
  archiveLand,
  archiveLandDocument,
  archiveLandValuation,
  createLand,
  createLandDocument,
  createLandValuation,
  deleteLand,
  deleteLandDocument,
  deleteLandValuation,
  downloadLandDocument,
  getLand,
  listLandDocuments,
  listLandValuations,
  listLands,
  listProjects,
  restoreLand,
  restoreLandDocument,
  restoreLandValuation,
  reverseGeocode,
  updateLand,
  updateLandDocument,
  updateLandValuation,
} from '@setout/api-client';
import { CountsService } from '../counts.service';
import { ChoiceStore } from '../ui/choice-store';
import { LoadTracker } from '../ui/request-status';
import { PAGE_SIZE, offsetOf } from '../ui/paging';
import { detailOf } from '../api-error';

@Injectable({
  providedIn: 'root',
})
export class LandService {
  private readonly api = inject(Api);
  private readonly counts = inject(CountsService);

  private readonly state = signal<LandRead[]>([]);
  private readonly totalState = signal(0);
  private readonly pageState = signal(1);
  private readonly searchState = signal('');
  private readonly archivedState = signal(false);
  private readonly choiceStore = new ChoiceStore<LandRead>((params) =>
    this.api.invoke(listLands, params),
  );

  private readonly tracker = new LoadTracker();

  readonly lands = this.state.asReadonly();
  readonly total = this.totalState.asReadonly();
  readonly status = this.tracker.status;
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly page = this.pageState.asReadonly();
  readonly choices = this.choiceStore.items;
  readonly choicesTotal = this.choiceStore.total;
  readonly choicesHasMore = this.choiceStore.hasMore;
  readonly choicesLoading = this.choiceStore.loading;

  async load(search?: string, includeArchived = false): Promise<void> {
    this.searchState.set(search ?? '');
    this.archivedState.set(includeArchived);
    await this.goTo(1);
  }

  async loadChoices(search = ''): Promise<void> {
    await this.choiceStore.load(search);
  }

  async loadMoreChoices(): Promise<void> {
    await this.choiceStore.loadMore();
  }

  async goTo(page: number, quiet = false): Promise<void> {
    const requestId = this.tracker.start(quiet);
    this.loading.set(true);
    this.error.set(null);
    try {
      const rows = await this.api.invoke(listLands, {
        search: this.searchState() || undefined,
        include_archived: this.archivedState(),
        limit: PAGE_SIZE,
        offset: offsetOf(page),
      });
      if (!this.tracker.settle(requestId, 'ready')) {
        return;
      }
      this.state.set(rows.items);
      this.totalState.set(rows.total);
      this.pageState.set(page);
    } catch {
      if (!this.tracker.settle(requestId, 'error')) {
        return;
      }
      this.error.set('Could not load the land records.');
    } finally {
      if (this.tracker.isCurrent(requestId)) {
        this.loading.set(false);
      }
    }
  }

  private async refresh(): Promise<void> {
    const currentPage = this.pageState();
    await this.goTo(currentPage, true);
    if (this.state().length === 0 && currentPage > 1) {
      await this.goTo(currentPage - 1, true);
    }
  }

  async create(body: LandCreate): Promise<LandRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const created = await this.api.invoke(createLand, { body });
      await this.goTo(this.pageState());
      this.choiceStore.prepend(created);
      void this.counts.load();
      return created;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not create the land record.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async edit(landId: string, body: LandUpdate): Promise<LandRead | null> {
    if (this.saving()) return null;
    this.saving.set(true);
    this.error.set(null);
    try {
      const updated = await this.api.invoke(updateLand, { land_id: landId, body });
      this.state.update((rows) => rows.map((row) => (row.id === landId ? updated : row)));
      return updated;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the land record.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async archive(landId: string): Promise<void> {
    await this.api.invoke(archiveLand, { land_id: landId });
    await this.refresh();
    void this.counts.load();
  }

  async restore(landId: string): Promise<void> {
    await this.api.invoke(restoreLand, { land_id: landId });
    await this.refresh();
    void this.counts.load();
  }

  async delete(landId: string): Promise<void> {
    await this.api.invoke(deleteLand, { land_id: landId });
    await this.refresh();
    void this.counts.load();
  }

  async get(landId: string): Promise<LandRead | null> {
    try {
      return await this.api.invoke(getLand, { land_id: landId });
    } catch {
      this.error.set('Could not load the land record.');
      return null;
    }
  }

  /** Projects on the land with their spending; empty when the list cannot be loaded. */
  async projects(landId: string): Promise<ProjectRead[]> {
    try {
      const page = await this.api.invoke(listProjects, {
        land_id: landId,
        include_archived: true,
        limit: 100,
      });
      return page.items;
    } catch {
      return [];
    }
  }

  async documents(landId: string, includeArchived = false): Promise<LandDocumentRead[] | null> {
    try {
      const body = await this.api.invoke(listLandDocuments, {
        land_id: landId,
        include_archived: includeArchived || undefined,
      });
      return body.items;
    } catch {
      return null;
    }
  }

  async createDocument(
    landId: string,
    kind: LandDocumentKind,
    file: File,
    notes?: string | null,
  ): Promise<LandDocumentRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      return await this.api.invoke(createLandDocument, {
        land_id: landId,
        // The generated body types the file as a string; the SDK wants the File.
        body: { file: file as unknown as string, kind, notes: notes ?? undefined },
      });
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not upload the document.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  documentUrl(documentId: string): string {
    const path = downloadLandDocument.PATH.replace('{document_id}', documentId);
    return `${this.api.rootUrl}${path}`;
  }

  async archiveDocument(documentId: string): Promise<void> {
    await this.api.invoke(archiveLandDocument, { document_id: documentId });
  }

  async restoreDocument(documentId: string): Promise<void> {
    await this.api.invoke(restoreLandDocument, { document_id: documentId });
  }

  async deleteDocument(documentId: string): Promise<void> {
    await this.api.invoke(deleteLandDocument, { document_id: documentId });
  }

  async editDocument(
    documentId: string,
    body: LandDocumentUpdate,
  ): Promise<LandDocumentRead | null> {
    this.error.set(null);
    try {
      return await this.api.invoke(updateLandDocument, { document_id: documentId, body });
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the document.');
      return null;
    }
  }

  async valuations(landId: string, includeArchived = false): Promise<LandValuationRead[] | null> {
    try {
      const body = await this.api.invoke(listLandValuations, {
        land_id: landId,
        include_archived: includeArchived || undefined,
      });
      return body.items;
    } catch {
      return null;
    }
  }

  async createValuation(
    landId: string,
    body: LandValuationCreate,
  ): Promise<LandValuationRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      return await this.api.invoke(createLandValuation, { land_id: landId, body });
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the valuation.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async editValuation(
    valuationId: string,
    body: LandValuationUpdate,
  ): Promise<LandValuationRead | null> {
    this.error.set(null);
    try {
      return await this.api.invoke(updateLandValuation, { valuation_id: valuationId, body });
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the valuation.');
      return null;
    }
  }

  async archiveValuation(valuationId: string): Promise<void> {
    await this.api.invoke(archiveLandValuation, { valuation_id: valuationId });
  }

  async restoreValuation(valuationId: string): Promise<void> {
    await this.api.invoke(restoreLandValuation, { valuation_id: valuationId });
  }

  async deleteValuation(valuationId: string): Promise<void> {
    await this.api.invoke(deleteLandValuation, { valuation_id: valuationId });
  }

  /** Reverse geocodes a point; null when the geocoder is disabled or unreachable. */
  async reverseGeocode(latitude: number, longitude: number): Promise<GeocodedPlace | null> {
    try {
      return await this.api.invoke(reverseGeocode, { latitude, longitude });
    } catch {
      // Geocoding is advisory, so failures are not shown.
      return null;
    }
  }
}
