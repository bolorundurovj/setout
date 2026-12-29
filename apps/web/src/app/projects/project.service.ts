import { Injectable, computed, inject, signal } from '@angular/core';
import {
  Api,
  CurrencyRead,
  ProjectCreate,
  ProjectRead,
  ProjectStatus,
  ProjectSummary,
  ProjectUpdate,
  archiveProject,
  createProject,
  deleteProject,
  getProject,
  getProjectSummary,
  listCurrencies,
  listProjects,
  restoreProject,
  updateProject,
} from '@setout/api-client';
import { CountsService } from '../counts.service';
import { detailOf } from '../api-error';
import { ChoiceStore } from '../ui/choice-store';
import { LoadTracker } from '../ui/request-status';
import { SCROLL_PAGE_SIZE } from '../ui/paging';

@Injectable({
  providedIn: 'root',
})
export class ProjectService {
  private readonly api = inject(Api);
  private readonly counts = inject(CountsService);

  private readonly projectsState = signal<ProjectRead[]>([]);
  private readonly currencyState = signal<CurrencyRead[]>([]);
  private readonly summaryState = signal<ProjectSummary | null>(null);
  private readonly totalState = signal(0);
  private readonly includeArchivedState = signal(false);
  private readonly statusFilterState = signal<ProjectStatus | null>(null);
  private readonly choiceStore = new ChoiceStore<ProjectRead>((params) =>
    this.api.invoke(listProjects, params),
  );

  private readonly tracker = new LoadTracker();

  readonly projects = this.projectsState.asReadonly();
  readonly currencies = this.currencyState.asReadonly();
  readonly summary = this.summaryState.asReadonly();
  readonly choices = this.choiceStore.items;
  readonly choicesTotal = this.choiceStore.total;
  readonly choicesHasMore = this.choiceStore.hasMore;
  readonly choicesLoading = this.choiceStore.loading;
  readonly status = this.tracker.status;
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly hasProjects = computed(() => this.projectsState().length > 0);
  readonly total = this.totalState.asReadonly();
  readonly hasMore = computed(() => this.projectsState().length < this.totalState());

  async loadChoices(search = ''): Promise<void> {
    await this.choiceStore.load(search);
  }

  async loadMoreChoices(): Promise<void> {
    await this.choiceStore.loadMore();
  }

  async load(includeArchived = false, status: ProjectStatus | null = null): Promise<void> {
    this.includeArchivedState.set(includeArchived);
    this.statusFilterState.set(status);
    const requestId = this.tracker.start();
    this.loading.set(true);
    this.error.set(null);
    try {
      const page = await this.api.invoke(listProjects, {
        include_archived: includeArchived,
        status,
        limit: SCROLL_PAGE_SIZE,
        offset: 0,
      });
      if (!this.tracker.settle(requestId, 'ready')) {
        return;
      }
      this.projectsState.set(page.items);
      this.totalState.set(page.total);
    } catch {
      if (!this.tracker.settle(requestId, 'error')) {
        return;
      }
      this.error.set('Could not load the projects.');
    } finally {
      if (this.tracker.isCurrent(requestId)) {
        this.loading.set(false);
      }
    }
    await this.loadSummary();
  }

  async loadMore(): Promise<void> {
    if (this.loading() || !this.hasMore()) {
      return;
    }
    this.loading.set(true);
    try {
      const page = await this.api.invoke(listProjects, {
        include_archived: this.includeArchivedState(),
        status: this.statusFilterState(),
        limit: SCROLL_PAGE_SIZE,
        offset: this.projectsState().length,
      });
      this.projectsState.update((projects) => [...projects, ...page.items]);
      this.totalState.set(page.total);
    } catch {
      this.error.set('Could not load more of the projects.');
    } finally {
      this.loading.set(false);
    }
  }

  async loadSummary(): Promise<void> {
    try {
      this.summaryState.set(await this.api.invoke(getProjectSummary));
    } catch {
      this.summaryState.set(null);
    }
  }

  async get(id: string): Promise<ProjectRead | null> {
    try {
      return await this.api.invoke(getProject, { project_id: id });
    } catch {
      this.error.set('Could not load the project.');
      return null;
    }
  }

  async loadCurrencies(): Promise<void> {
    if (this.currencyState().length > 0) {
      return;
    }
    try {
      this.currencyState.set(await this.api.invoke(listCurrencies));
    } catch {
      this.error.set('Could not load currencies.');
    }
  }

  async create(body: ProjectCreate): Promise<ProjectRead | null> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const created = await this.api.invoke(createProject, { body });
      this.projectsState.update((projects) => [created, ...projects]);
      this.totalState.update((total) => total + 1);
      this.choiceStore.prepend(created);
      await this.loadSummary();
      void this.counts.load();
      return created;
    } catch {
      this.error.set('Could not create the project.');
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  async update(id: string, body: ProjectUpdate): Promise<ProjectRead | null> {
    this.error.set(null);
    try {
      const updated = await this.api.invoke(updateProject, { project_id: id, body });
      const filter = this.statusFilterState();
      if (filter && updated.status !== filter && this.projectsState().some((p) => p.id === id)) {
        this.projectsState.update((projects) => projects.filter((p) => p.id !== id));
        this.totalState.update((total) => Math.max(0, total - 1));
      } else {
        this.projectsState.update((projects) => projects.map((p) => (p.id === id ? updated : p)));
      }
      await this.loadSummary();
      return updated;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the project.');
      return null;
    }
  }

  async archive(id: string): Promise<void> {
    await this.api.invoke(archiveProject, { project_id: id });
    this.projectsState.update((projects) => projects.filter((p) => p.id !== id));
    this.totalState.update((total) => Math.max(0, total - 1));
    await this.loadSummary();
    void this.counts.load();
  }

  async restore(id: string): Promise<void> {
    const restored = await this.api.invoke(restoreProject, { project_id: id });
    this.projectsState.update((projects) => projects.map((p) => (p.id === id ? restored : p)));
    await this.loadSummary();
    void this.counts.load();
  }

  async delete(id: string): Promise<void> {
    await this.api.invoke(deleteProject, { project_id: id });
    this.projectsState.update((projects) => projects.filter((p) => p.id !== id));
    this.totalState.update((total) => Math.max(0, total - 1));
    await this.loadSummary();
    void this.counts.load();
  }
}
