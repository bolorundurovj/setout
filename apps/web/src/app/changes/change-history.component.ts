import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ChangeField, ChangeRead } from '@setout/api-client';
import { formatAmount } from '../budget/money';
import { symbolAmount } from '../compare/amounts';
import { formatDay, parseTimestamp } from '../shared/dates';
import { ChangeService, ChangeTarget } from './change.service';
import {
  ACTION_LABELS,
  CHANGE_KINDS,
  FEED_VERBS,
  MONEY_FIELDS,
  NAME_FIELDS,
  changeKind,
  entityNoun,
  fieldLabel,
} from './labels';

const WHEN = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const DAY_IN_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const DAY_WITH_YEAR = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

// Bookkeeping columns that say nothing to a reader of the activity feed.
const HIDDEN_FIELDS = new Set([
  'archived_at',
  'checksum',
  'id',
  'project_id',
  'sort_order',
  'storage_key',
]);

// Values of a new record, in the order the feed reads them; unlisted fields follow.
const FEED_ORDER = [
  'amount',
  'agreed_amount',
  'budgeted_amount',
  'category_id',
  'agreement_id',
  'vendor_id',
  'item_id',
  'paid_by_id',
];

/** A Title Case field label as the start of a sentence: "Land Record" reads "Land record". */
function sentenceLabel(label: string): string {
  const [first, ...rest] = label.split(' ');
  return [first, ...rest.map((word) => word.toLowerCase())].join(' ');
}

export interface LandLink {
  id: string;
  name: string;
}

export interface ChangeLine {
  label: string;
  before: string | null;
  after: string | null;
}

export interface ChangeDay {
  key: string;
  label: string;
  changes: ChangeRead[];
}

function dayKey(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

@Component({
  selector: 'app-change-history',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './change-history.component.html',
  styleUrl: './change-history.component.scss',
})
export class ChangeHistoryComponent {
  readonly target = input.required<ChangeTarget>();
  readonly exponent = input(2);
  /** The project currency, so the feed writes amounts with their symbol. */
  readonly currency = input('');
  /** The project's land record, linked where the feed names it. */
  readonly land = input<LandLink | null>(null);

  readonly changes = inject(ChangeService);

  readonly kinds = CHANGE_KINDS;
  readonly kind = signal('all');

  readonly list = computed(() => this.changes.forTarget(this.target()));
  readonly status = computed(() => this.changes.status(this.target()));
  readonly showsRecord = computed(() => 'projectId' in this.target());
  readonly hasMore = computed(() => this.list().rows.length < this.list().total);

  readonly shown = computed(() => {
    const kind = this.kind();
    const rows = this.list().rows;
    return kind === 'all' ? rows : rows.filter((row) => changeKind(row.entity) === kind);
  });

  readonly days = computed<ChangeDay[]>(() => {
    const days: ChangeDay[] = [];
    for (const change of this.shown()) {
      const stamp = parseTimestamp(change.created_at);
      const key = dayKey(stamp);
      const last = days[days.length - 1];
      if (last?.key === key) {
        last.changes.push(change);
      } else {
        days.push({ key, label: this.dayLabel(stamp), changes: [change] });
      }
    }
    return days;
  });

  readonly kindLabel = computed(
    () => this.kinds.find((kind) => kind.key === this.kind())?.label ?? '',
  );

  constructor() {
    effect(() => {
      const target = this.target();
      untracked(() => void this.changes.load(target));
    });
  }

  loadMore(): void {
    void this.changes.loadMore(this.target());
  }

  action(change: ChangeRead): string {
    return ACTION_LABELS[change.action] ?? change.action;
  }

  headline(change: ChangeRead): string {
    if (change.action === 'import') {
      return 'Spreadsheet imported';
    }
    if (this.landChange(change)) {
      return 'Project';
    }
    const verb = FEED_VERBS[change.action] ?? change.action;
    return `${entityNoun(change.entity)} ${verb}${change.entity_name ? ':' : ''}`;
  }

  /** Words between the headline and the subject, for entries that read as a sentence. */
  phrase(change: ChangeRead): string {
    const land = this.landChange(change);
    if (!land) {
      return '';
    }
    return land.after ? 'linked to land record' : 'unlinked from land record';
  }

  subject(change: ChangeRead): string {
    if (change.action === 'import') {
      return '';
    }
    const land = this.landChange(change);
    if (land) {
      return String(land.after ?? land.before ?? '');
    }
    return change.entity_name ?? '';
  }

  /** The project's land record when the subject names it, so the feed can link to it. */
  subjectLand(change: ChangeRead): LandLink | null {
    const land = this.land();
    return land && this.landChange(change) && this.subject(change) === land.name ? land : null;
  }

  /** The land record field of a project edit that changed nothing else. */
  private landChange(change: ChangeRead): ChangeField | null {
    if (change.entity !== 'project' || change.action !== 'update') {
      return null;
    }
    const fields = change.fields.filter((field) => !HIDDEN_FIELDS.has(field.name));
    return fields.length === 1 && fields[0].name === 'land_id' ? fields[0] : null;
  }

  tone(change: ChangeRead): string {
    if (change.action === 'delete') {
      return 'danger';
    }
    switch (changeKind(change.entity)) {
      case 'expenses':
        return 'info';
      case 'project':
        return 'ok';
      default:
        return '';
    }
  }

  who(change: ChangeRead): string {
    return change.user_name ?? 'Setout';
  }

  /** The feed has one account, so it names only changes Setout made itself. */
  feedWho(change: ChangeRead): string {
    return change.user_name ? '' : 'Setout';
  }

  when(change: ChangeRead): string {
    return WHEN.format(parseTimestamp(change.created_at));
  }

  time(change: ChangeRead): string {
    return TIME.format(parseTimestamp(change.created_at));
  }

  lines(change: ChangeRead): ChangeLine[] {
    if (change.action === 'archive' || change.action === 'restore') {
      return [];
    }
    return change.fields
      .filter((field) => !HIDDEN_FIELDS.has(field.name))
      .map((field) => ({
        label: fieldLabel(field.name),
        before: change.action === 'update' ? this.display(field, field.before) : null,
        after:
          change.action === 'delete'
            ? this.display(field, field.before)
            : this.display(field, field.after),
      }));
  }

  valueText(line: ChangeLine): string {
    return line.before === null ? (line.after ?? '') : `${line.before} → ${line.after}`;
  }

  /** What the feed shows under an entry: one line per edited field, or one line of values. */
  details(change: ChangeRead): string[] {
    switch (change.action) {
      case 'archive':
      case 'restore':
        return [];
      case 'update':
        return change.fields
          .filter((field) => !HIDDEN_FIELDS.has(field.name))
          .map(
            (field) =>
              `${sentenceLabel(fieldLabel(field.name))}: ${this.feedValue(field, field.before)} → ${this.feedValue(field, field.after)}`,
          );
      case 'import': {
        const counts = change.fields.map((field) => `${fieldLabel(field.name)}: ${field.after}`);
        return counts.length ? [counts.join(' · ')] : [];
      }
      default: {
        const nameField = NAME_FIELDS[change.entity];
        const rank = (name: string) => {
          const index = FEED_ORDER.indexOf(name);
          return index < 0 ? FEED_ORDER.length : index;
        };
        const values = change.fields
          .filter((field) => !HIDDEN_FIELDS.has(field.name) && field.name !== nameField)
          .sort((a, b) => rank(a.name) - rank(b.name))
          .map((field) => {
            const value = change.action === 'delete' ? field.before : field.after;
            if (value === null || value === undefined || value === '' || value === false) {
              return null;
            }
            if (field.name === 'spent_on' && this.sameDay(value, change.created_at)) {
              return null;
            }
            const text = this.feedValue(field, value);
            if (field.name === 'agreement_id') {
              return `${text} agreement`;
            }
            if (field.name === 'paid_by_id') {
              return `paid by ${text}`;
            }
            return this.speaksForItself(field.name)
              ? text
              : `${sentenceLabel(fieldLabel(field.name))}: ${text}`;
          })
          .filter((value): value is string => value !== null);
        return values.length ? [values.join(' · ')] : [];
      }
    }
  }

  private feedValue(field: ChangeField, value: unknown): string {
    if (value === null || value === undefined || value === '') {
      return 'none';
    }
    if (MONEY_FIELDS.has(field.name) && typeof value === 'number' && this.currency()) {
      return symbolAmount(value, this.currency(), this.exponent());
    }
    return this.display(field, value);
  }

  private sameDay(value: unknown, stamp: string): boolean {
    return typeof value === 'string' && value.slice(0, 10) === dayKey(parseTimestamp(stamp));
  }

  private speaksForItself(name: string): boolean {
    return MONEY_FIELDS.has(name) || name.endsWith('_id') || name === 'spent_on';
  }

  private dayLabel(stamp: Date): string {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const key = dayKey(stamp);
    if (key === dayKey(today)) {
      return 'Today';
    }
    if (key === dayKey(yesterday)) {
      return 'Yesterday';
    }
    return stamp.getFullYear() === today.getFullYear()
      ? DAY_IN_YEAR.format(stamp)
      : DAY_WITH_YEAR.format(stamp);
  }

  private display(field: ChangeField, value: unknown): string {
    if (value === null || value === undefined || value === '') {
      return 'Not set';
    }
    if (MONEY_FIELDS.has(field.name) && typeof value === 'number') {
      return formatAmount(value, this.exponent());
    }
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return formatDay(value);
    }
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
      return WHEN.format(parseTimestamp(value));
    }
    if (typeof value === 'object') {
      // A stored object such as a boundary renders as JSON, not [object Object].
      return JSON.stringify(value);
    }
    return String(value);
  }
}
