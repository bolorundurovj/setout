import { Injectable, inject, signal } from '@angular/core';
import { detailOf } from '../api-error';
import {
  Api,
  DeliveryCreate,
  DeliveryCurrencyTotal,
  DeliveryRead,
  DeliveryUpdate,
  ExpenseRead,
  archiveDelivery,
  createDelivery,
  deleteDelivery,
  getExpense,
  listAllDeliveries,
  listDeliveries,
  listExpenses,
  receiveDelivery,
  restoreDelivery,
  unreceiveDelivery,
  updateDelivery,
} from '@setout/api-client';
import { PAGE_SIZE, PICKER_PAGE_SIZE, offsetOf } from '../ui/paging';
import { KeyedLoadTracker, type RequestStatus } from '../ui/request-status';

export interface DeliveryList {
  readonly rows: DeliveryRead[];
  readonly total: number;
  readonly currencyTotals?: DeliveryCurrencyTotal[];
  readonly outstandingAmount: number;
}

const EMPTY: DeliveryList = { rows: [], total: 0, outstandingAmount: 0 };

function adjustTotals(list: DeliveryList, row: DeliveryRead, delta: number) {
  return list.currencyTotals?.map((total) =>
    total.currency_code === row.currency_code ? { ...total, amount: total.amount + delta } : total,
  );
}

@Injectable({
  providedIn: 'root',
})
export class DeliveryService {
  private readonly api = inject(Api);

  private readonly state = signal<Record<string, DeliveryList>>({});
  private readonly tracker = new KeyedLoadTracker();

  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  private readonly expenseChoiceState = signal<ExpenseRead[]>([]);
  private expenseChoiceRequest = 0;
  readonly expenseChoices = this.expenseChoiceState.asReadonly();
  readonly expenseChoicesTotal = signal(0);
  readonly expenseChoicesLoading = signal(false);

  private readonly expenseNameState = signal<Readonly<Record<string, string>>>({});
  /** Descriptions of the expenses that paid for listed deliveries, by expense id. */
  readonly expenseNames = this.expenseNameState.asReadonly();

  /** Fetches the descriptions not already known, one request per expense. */
  async loadExpenseNames(expenseIds: string[]): Promise<void> {
    const known = this.expenseNameState();
    const missing = [...new Set(expenseIds)].filter((id) => !(id in known));
    if (missing.length === 0) return;
    const found = await Promise.all(
      missing.map(async (id) => {
        try {
          const expense = await this.api.invoke(getExpense, { expense_id: id });
          return [id, expense.description] as const;
        } catch {
          return null;
        }
      }),
    );
    const names = Object.fromEntries(found.filter((entry) => entry !== null));
    this.expenseNameState.update((all) => ({ ...all, ...names }));
  }

  outstanding(projectId: string): DeliveryList {
    return this.state()[`project:${projectId}:outstanding`] ?? EMPTY;
  }

  received(projectId: string): DeliveryList {
    return this.state()[`project:${projectId}:received`] ?? EMPTY;
  }

  forVendor(vendorId: string): DeliveryList {
    return this.state()[`vendor:${vendorId}`] ?? EMPTY;
  }

  outstandingStatus(projectId: string): RequestStatus {
    return this.tracker.status(`project:${projectId}:outstanding`);
  }

  receivedStatus(projectId: string): RequestStatus {
    return this.tracker.status(`project:${projectId}:received`);
  }

  vendorStatus(vendorId: string): RequestStatus {
    return this.tracker.status(`vendor:${vendorId}`);
  }

  async loadOutstanding(
    projectId: string,
    page = 1,
    includeArchived = false,
    quiet = false,
  ): Promise<void> {
    await this.load(
      `project:${projectId}:outstanding`,
      page,
      { project_id: projectId, outstanding_only: true, include_archived: includeArchived },
      quiet,
    );
  }

  async loadReceived(
    projectId: string,
    page = 1,
    includeArchived = false,
    quiet = false,
  ): Promise<void> {
    await this.load(
      `project:${projectId}:received`,
      page,
      { project_id: projectId, received_only: true, include_archived: includeArchived },
      quiet,
    );
  }

  async loadForVendor(vendorId: string, page = 1, quiet = false): Promise<void> {
    await this.load(
      `vendor:${vendorId}`,
      page,
      { vendor_id: vendorId, outstanding_only: true },
      quiet,
    );
  }

  /** Expenses a new delivery can be recorded against, newest first. */
  async loadExpenseChoices(projectId: string, search = ''): Promise<void> {
    const request = ++this.expenseChoiceRequest;
    this.expenseChoicesLoading.set(true);
    try {
      const page = await this.api.invoke(listExpenses, {
        project_id: projectId,
        search: search.trim() || null,
        limit: PICKER_PAGE_SIZE,
        offset: 0,
      });
      if (request !== this.expenseChoiceRequest) return;
      this.expenseChoiceState.set(page.items);
      this.expenseChoicesTotal.set(page.total);
    } catch {
      if (request !== this.expenseChoiceRequest) return;
      this.expenseChoiceState.set([]);
      this.expenseChoicesTotal.set(0);
    } finally {
      if (request === this.expenseChoiceRequest) this.expenseChoicesLoading.set(false);
    }
  }

  async add(projectId: string, body: DeliveryCreate): Promise<DeliveryRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const created = await this.api.invoke(createDelivery, { project_id: projectId, body });
      const key = `project:${projectId}:outstanding`;
      const current = this.state()[key] ?? EMPTY;
      this.put(key, {
        rows: [created, ...current.rows],
        total: current.total + 1,
        outstandingAmount: current.outstandingAmount + created.amount,
      });
      return created;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not save the delivery.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async update(deliveryId: string, body: DeliveryUpdate): Promise<DeliveryRead | null> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const changed = await this.api.invoke(updateDelivery, { delivery_id: deliveryId, body });
      this.replaceRow(changed);
      return changed;
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not update the delivery.');
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  async markReceived(deliveryId: string): Promise<void> {
    this.replaceRow(await this.api.invoke(receiveDelivery, { delivery_id: deliveryId }));
  }

  async markOutstanding(deliveryId: string): Promise<void> {
    this.replaceRow(await this.api.invoke(unreceiveDelivery, { delivery_id: deliveryId }));
  }

  async archive(deliveryId: string): Promise<void> {
    await this.api.invoke(archiveDelivery, { delivery_id: deliveryId });
    this.state.update((all) =>
      Object.fromEntries(
        Object.entries(all).map(([key, list]) => {
          const archived = list.rows.find((row) => row.id === deliveryId);
          if (!archived) {
            return [key, list];
          }
          return [
            key,
            {
              rows: list.rows.filter((row) => row.id !== deliveryId),
              total: Math.max(0, list.total - 1),
              currencyTotals: adjustTotals(
                list,
                archived,
                archived.received_at || archived.archived_at ? 0 : -archived.amount,
              ),
              outstandingAmount: archived.received_at
                ? list.outstandingAmount
                : Math.max(0, list.outstandingAmount - archived.amount),
            },
          ];
        }),
      ),
    );
  }

  async restore(deliveryId: string): Promise<DeliveryRead | null> {
    try {
      return await this.api.invoke(restoreDelivery, { delivery_id: deliveryId });
    } catch (e: unknown) {
      this.error.set(detailOf(e) ?? 'Could not restore that delivery.');
      return null;
    }
  }

  async delete(deliveryId: string): Promise<void> {
    await this.api.invoke(deleteDelivery, { delivery_id: deliveryId });
    this.state.update((all) =>
      Object.fromEntries(
        Object.entries(all).map(([key, list]) => {
          const matched = list.rows.find((row) => row.id === deliveryId);
          if (!matched) {
            return [key, list];
          }
          return [
            key,
            {
              rows: list.rows.filter((row) => row.id !== deliveryId),
              total: Math.max(0, list.total - 1),
              currencyTotals: adjustTotals(
                list,
                matched,
                matched.received_at || matched.archived_at ? 0 : -matched.amount,
              ),
              outstandingAmount: matched.received_at
                ? list.outstandingAmount
                : Math.max(0, list.outstandingAmount - matched.amount),
            },
          ];
        }),
      ),
    );
  }

  private async load(
    key: string,
    page: number,
    params: {
      project_id?: string;
      vendor_id?: string;
      outstanding_only?: boolean;
      received_only?: boolean;
      include_archived?: boolean;
    },
    quiet: boolean,
  ): Promise<void> {
    const requestId = this.tracker.start(key, quiet);
    this.error.set(null);
    const query = { ...params, limit: PAGE_SIZE, offset: offsetOf(page) };
    const projectId = params.project_id;
    try {
      const response =
        projectId === undefined
          ? await this.api.invoke(listAllDeliveries, query)
          : await this.api.invoke(listDeliveries, { ...query, project_id: projectId });
      if (!this.tracker.settle(key, requestId, 'ready')) {
        return;
      }
      this.put(key, {
        rows: response.items,
        total: response.total,
        outstandingAmount: response.outstanding_amount ?? 0,
        currencyTotals: response.outstanding_by_currency,
      });
    } catch {
      if (!this.tracker.settle(key, requestId, 'error')) {
        return;
      }
      this.error.set('Could not load the deliveries.');
      this.put(key, EMPTY);
    }
  }

  private put(key: string, list: DeliveryList): void {
    this.state.update((all) => ({ ...all, [key]: list }));
  }

  private replaceRow(changed: DeliveryRead): void {
    this.state.update((all) =>
      Object.fromEntries(
        Object.entries(all).map(([key, list]) => {
          const before = list.rows.find((row) => row.id === changed.id);
          if (!before) {
            return [key, list];
          }
          const outstandingBefore = before.received_at ? 0 : before.amount;
          const outstandingAfter = changed.received_at ? 0 : changed.amount;
          return [
            key,
            {
              rows: list.rows.map((row) => (row.id === changed.id ? changed : row)),
              total: list.total,
              currencyTotals: adjustTotals(list, changed, outstandingAfter - outstandingBefore),
              outstandingAmount: Math.max(
                0,
                list.outstandingAmount - outstandingBefore + outstandingAfter,
              ),
            },
          ];
        }),
      ),
    );
  }
}
