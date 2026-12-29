import { Injectable, inject } from '@angular/core';
import {
  Api,
  listAgreements,
  listBalances,
  listDeliveries,
  listExpenses,
} from '@setout/api-client';

/** Counts shown beside the project tabs; null when a count could not be loaded. */
export interface ProjectCounts {
  expenses: number | null;
  commitments: number | null;
}

async function totalOf(request: Promise<{ total: number }>): Promise<number | null> {
  try {
    return (await request).total;
  } catch {
    return null;
  }
}

@Injectable({
  providedIn: 'root',
})
export class ProjectCountsService {
  private readonly api = inject(Api);

  /** Commitments match the All chip on the Commitments tab: agreements, advances and outstanding deliveries. */
  async load(projectId: string): Promise<ProjectCounts> {
    const page = { project_id: projectId, limit: 1, offset: 0 };
    const [expenses, agreements, balances, deliveries] = await Promise.all([
      totalOf(this.api.invoke(listExpenses, page)),
      totalOf(this.api.invoke(listAgreements, page)),
      totalOf(this.api.invoke(listBalances, page)),
      totalOf(this.api.invoke(listDeliveries, { ...page, outstanding_only: true })),
    ]);
    const parts = [agreements, balances, deliveries];
    const commitments = parts.every((part) => part !== null)
      ? parts.reduce<number>((sum, part) => sum + (part ?? 0), 0)
      : null;
    return { expenses, commitments };
  }
}
