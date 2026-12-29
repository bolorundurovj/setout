import type { Api, ProjectRead } from '@setout/api-client';
import { byCurrency, recordExpenses, shortDay } from './record-expenses';

function project(id: string, currency: string): ProjectRead {
  return {
    id,
    name: `Project ${id}`,
    currency_code: currency,
    currency_exponent: 2,
    budgeted_amount: 0,
    spent_amount: 0,
    status: 'active',
    land_id: null,
    land_name: null,
    notes: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    archived_at: null,
  } as ProjectRead;
}

describe('record expenses', () => {
  it('adds amounts only within the same currency', () => {
    const totals = byCurrency([
      { currency_code: 'NGN', currency_exponent: 2, amount: 100 },
      { currency_code: 'USD', currency_exponent: 2, amount: 5 },
      { currency_code: 'NGN', currency_exponent: 2, amount: 50 },
    ]);
    expect(totals.map((t) => [t.currency_code, t.amount])).toEqual([
      ['NGN', 150],
      ['USD', 5],
    ]);
  });

  it('drops the year for days in the current year', () => {
    const today = new Date('2026-12-29T12:00:00');
    expect(shortDay('2026-12-06', today)).toBe('6 Dec');
    expect(shortDay('2025-12-06', today)).toBe('6 Dec 2025');
  });

  it('asks each project for matching expenses and lists them newest first', async () => {
    const calls: Record<string, unknown>[] = [];
    const api = {
      invoke: async (_fn: unknown, params: Record<string, unknown>) => {
        calls.push(params);
        const day = params['project_id'] === 'p1' ? '2026-11-02' : '2026-12-01';
        return {
          items: [{ id: `e-${params['project_id']}`, spent_on: day, created_at: day }],
          total: 1,
        };
      },
    } as unknown as Api;

    const rows = await recordExpenses(api, [project('p1', 'NGN'), project('p2', 'USD')], {
      vendor_id: 'v1',
    });

    expect(calls.map((c) => [c['project_id'], c['vendor_id']])).toEqual([
      ['p1', 'v1'],
      ['p2', 'v1'],
    ]);
    expect(rows.map((r) => [r.id, r.currency_code, r.project_name])).toEqual([
      ['e-p2', 'USD', 'Project p2'],
      ['e-p1', 'NGN', 'Project p1'],
    ]);
  });
});
