import type { Hit, HitGroup, SearchKind } from '@setout/api-client';
import { calendarDay, formatDay } from '../shared/dates';

export const GROUP_LABELS: Record<SearchKind, string> = {
  projects: 'Projects',
  lands: 'Land',
  expenses: 'Expenses',
  vendors: 'Vendors',
  people: 'People',
  items: 'Items',
};

export interface HitRoute {
  commands: unknown[];
  queryParams?: Record<string, string>;
}

export function hitRoute(kind: SearchKind, hit: Hit): HitRoute {
  switch (kind) {
    case 'expenses':
      return {
        commands: ['/projects', hit.project_id, 'expenses'],
        queryParams: { expense: hit.id },
      };
    case 'projects':
      return { commands: ['/projects', hit.id] };
    case 'lands':
      return { commands: ['/lands', hit.id] };
    case 'vendors':
      return { commands: ['/vendors', hit.id] };
    case 'people':
      return { commands: ['/people', hit.id] };
    case 'items':
      return { commands: ['/items', hit.id] };
  }
}

// Section order on the results page and in quick open.
const KIND_ORDER: SearchKind[] = ['projects', 'expenses', 'items', 'vendors', 'people', 'lands'];

// Records that share one section when more than one of them matches.
const RECORD_KINDS: SearchKind[] = ['items', 'vendors', 'people'];

const SINGULAR: Record<SearchKind, string> = {
  projects: 'Project',
  lands: 'Land',
  expenses: 'Expense',
  vendors: 'Vendor',
  people: 'Person',
  items: 'Item',
};

export interface HitEntry {
  kind: SearchKind;
  hit: Hit;
}

export interface HitSection {
  key: string;
  label: string;
  kinds: SearchKind[];
  total: number;
  shown: number;
  mixed: boolean;
  entries: HitEntry[];
}

export function sortGroups(groups: HitGroup[]): HitGroup[] {
  return groups
    .filter((group) => group.hits.length > 0)
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

/** Groups in display order, with items, vendors and people sharing one section. */
export function hitSections(groups: HitGroup[]): HitSection[] {
  const sorted = sortGroups(groups);
  const records = sorted.filter((group) => RECORD_KINDS.includes(group.kind));
  const sections: HitSection[] = [];
  for (const group of sorted) {
    const merged = records.length > 1 && RECORD_KINDS.includes(group.kind);
    if (merged && group !== records[0]) continue;
    const members = merged ? records : [group];
    sections.push({
      key: merged ? 'records' : group.kind,
      label: joinLabels(members.map((member) => GROUP_LABELS[member.kind])),
      kinds: members.map((member) => member.kind),
      total: members.reduce((sum, member) => sum + member.total, 0),
      shown: members.reduce((sum, member) => sum + member.hits.length, 0),
      mixed: merged,
      entries: members.flatMap((member) => member.hits.map((hit) => ({ kind: member.kind, hit }))),
    });
  }
  return sections;
}

function joinLabels(labels: string[]): string {
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0];
}

const SHORT_DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** A date-only string as '12 Nov' in the current year, or with its year otherwise. */
export function shortDay(value: string): string {
  const day = calendarDay(value);
  return day.getFullYear() === new Date().getFullYear() ? SHORT_DAY.format(day) : formatDay(value);
}

/**
 * The line under a hit. Expenses name their project, then the vendor when the
 * hit carries one, then the day. Mixed sections lead with the record type.
 */
export function hitDetail(
  entry: HitEntry,
  options: { projectName?: string; mixed?: boolean; vendor?: boolean } = {},
): string {
  const { kind, hit } = entry;
  const parts: string[] = [];
  if (options.mixed) parts.push(SINGULAR[kind]);
  if (kind === 'expenses') {
    const project = options.projectName ?? '';
    parts.push(project || hit.detail);
    if (options.vendor && project && hit.detail !== project) parts.push(hit.detail);
    if (hit.spent_on) parts.push(shortDay(hit.spent_on));
  } else if (kind === 'items') {
    parts.push(hit.detail === 'no unit' ? hit.detail : `per ${hit.detail}`);
  } else {
    parts.push(hit.detail);
  }
  return parts.filter(Boolean).join(' · ');
}
