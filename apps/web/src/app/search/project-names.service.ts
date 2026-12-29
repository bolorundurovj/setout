import { Injectable, inject, signal } from '@angular/core';
import { Api, getProject, type SearchResults } from '@setout/api-client';

/** Project names for expense hits, which carry only the project id. */
@Injectable({
  providedIn: 'root',
})
export class ProjectNamesService {
  private readonly api = inject(Api);
  private readonly requested = new Set<string>();

  readonly names = signal<Record<string, string>>({});

  name(id: string | null | undefined): string | undefined {
    return id ? this.names()[id] : undefined;
  }

  async load(results: SearchResults | null): Promise<void> {
    const ids = new Set<string>();
    for (const group of results?.groups ?? []) {
      if (group.kind !== 'expenses') continue;
      for (const hit of group.hits) {
        if (hit.project_id && !this.requested.has(hit.project_id)) ids.add(hit.project_id);
      }
    }
    await Promise.all([...ids].map((id) => this.fetch(id)));
  }

  private async fetch(id: string): Promise<void> {
    this.requested.add(id);
    try {
      const project = await this.api.invoke(getProject, { project_id: id });
      if (project?.name) {
        this.names.update((names) => ({ ...names, [id]: project.name }));
      }
    } catch {
      this.requested.delete(id);
    }
  }
}
