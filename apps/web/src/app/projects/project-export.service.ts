import { Injectable, inject } from '@angular/core';
import { Api, exportProjectCsv, exportProjectReport, exportProjectXlsx } from '@setout/api-client';
import { ToastService } from '../toast.service';

export type ExportKind = 'workbook' | 'budget' | 'expenses' | 'report';

export interface ExportOption {
  kind: ExportKind;
  label: string;
  detail: string;
  extension: string;
}

export const EXPORT_OPTIONS: readonly ExportOption[] = [
  {
    kind: 'workbook',
    label: 'Workbook',
    detail: 'Budget, expenses and commitments',
    extension: '.xlsx',
  },
  { kind: 'budget', label: 'Budget', detail: 'One row per budget item', extension: '.csv' },
  { kind: 'expenses', label: 'Expenses', detail: 'One row per expense', extension: '.csv' },
  {
    kind: 'report',
    label: 'Project Report',
    detail: 'Totals, categories and months',
    extension: '.pdf',
  },
];

@Injectable({
  providedIn: 'root',
})
export class ProjectExportService {
  private readonly api = inject(Api);
  private readonly toast = inject(ToastService);

  url(projectId: string, kind: ExportKind): string {
    const root = this.api.rootUrl;
    switch (kind) {
      case 'workbook':
        return root + exportProjectXlsx.PATH.replace('{project_id}', projectId);
      case 'report':
        return root + exportProjectReport.PATH.replace('{project_id}', projectId);
      default:
        return `${root}${exportProjectCsv.PATH.replace('{project_id}', projectId)}?sheet=${kind}`;
    }
  }

  async download(projectId: string, kind: ExportKind): Promise<void> {
    const fallback = {
      workbook: 'project.xlsx',
      budget: 'budget.csv',
      expenses: 'expenses.csv',
      report: 'report.pdf',
    }[kind];
    const message = {
      workbook: 'Workbook download started.',
      budget: 'Budget CSV download started.',
      expenses: 'Expenses CSV download started.',
      report: 'Report download started.',
    }[kind];
    try {
      const response = await fetch(this.url(projectId, kind), { credentials: 'include' });
      if (!response.ok) throw new Error();
      const disposition = response.headers.get('content-disposition') ?? '';
      const name = /filename="([^"]+)"/i.exec(disposition)?.[1] ?? fallback;
      const link = document.createElement('a');
      const objectUrl = URL.createObjectURL(await response.blob());
      link.href = objectUrl;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
      this.toast.show(message);
    } catch {
      this.toast.show('Could not download the export.', 'error');
    }
  }
}
