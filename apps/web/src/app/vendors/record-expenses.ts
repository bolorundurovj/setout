import {
  Api,
  type ExpenseRead,
  type ListExpenses$Params,
  type ProjectRead,
  listExpenses,
  listProjects,
} from '@setout/api-client';
import { formatMoney } from '../budget/money';
import { calendarDay } from '../shared/dates';
import { PICKER_PAGE_SIZE } from '../ui/paging';

export type RecordFilter = Pick<ListExpenses$Params, 'vendor_id' | 'paid_by_id' | 'item_id'>;

export interface RecordExpense extends ExpenseRead {
  project_name: string;
  currency_code: string;
  currency_exponent: number;
}

export interface CurrencyFigure {
  currency_code: string;
  currency_exponent: number;
  amount: number;
}

export async function allPages<T>(
  fetch: (offset: number) => Promise<{ items: T[]; total: number }>,
): Promise<T[]> {
  const rows: T[] = [];
  let total = Infinity;
  while (rows.length < total) {
    const page = await fetch(rows.length);
    rows.push(...page.items);
    total = page.total;
    if (page.items.length === 0) {
      break;
    }
  }
  return rows;
}

// Archived projects answer 404 on per-project endpoints, so only active ones are listed.
export function activeProjects(api: Api): Promise<ProjectRead[]> {
  return allPages((offset) => api.invoke(listProjects, { limit: PICKER_PAGE_SIZE, offset }));
}

/** Every expense matching the filter in the given projects, newest first. */
export async function recordExpenses(
  api: Api,
  projects: ProjectRead[],
  filter: RecordFilter,
): Promise<RecordExpense[]> {
  const perProject = await Promise.all(
    projects.map(async (project) => {
      const rows = await allPages((offset) =>
        api.invoke(listExpenses, {
          project_id: project.id,
          ...filter,
          limit: PICKER_PAGE_SIZE,
          offset,
        }),
      );
      return rows.map((row) => ({
        ...row,
        project_name: project.name,
        currency_code: project.currency_code,
        currency_exponent: project.currency_exponent,
      }));
    }),
  );
  return perProject
    .flat()
    .sort(
      (a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at),
    );
}

/** Adds amounts within each currency; different currencies stay apart. */
export function byCurrency(rows: CurrencyFigure[]): CurrencyFigure[] {
  const totals = new Map<string, CurrencyFigure>();
  for (const row of rows) {
    const existing = totals.get(row.currency_code);
    if (existing) {
      existing.amount += row.amount;
    } else {
      totals.set(row.currency_code, { ...row });
    }
  }
  return [...totals.values()];
}

export function figureMoney(figure: CurrencyFigure): string {
  return formatMoney(figure.amount, figure.currency_code, figure.currency_exponent);
}

export function expenseMoney(row: RecordExpense): string {
  return formatMoney(row.amount, row.currency_code, row.currency_exponent);
}

const SHORT_DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const YEAR_DAY = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** '6 Dec' for a day in the current year, '6 Dec 2025' otherwise. */
export function shortDay(value: string, today = new Date()): string {
  const day = calendarDay(value);
  return day.getFullYear() === today.getFullYear() ? SHORT_DAY.format(day) : YEAR_DAY.format(day);
}
