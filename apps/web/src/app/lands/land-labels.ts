import type { LandDocumentKind, LandRead, LandSizeUnit } from '@setout/api-client';
import { formatMoney, formatNumber, toMajor } from '../budget/money';

const KIND_NAMES: Record<string, string> = {
  certificate_of_occupancy: 'Certificate of Occupancy',
  survey_plan: 'Survey Plan',
  deed: 'Deed',
  architectural_plan: 'Architectural Plan',
  receipt: 'Receipt',
  other: 'Other',
};

const UNIT_NAMES: Record<string, [string, string]> = {
  sqm: ['sqm', 'sqm'],
  hectare: ['hectare', 'hectares'],
  acre: ['acre', 'acres'],
  plot: ['plot', 'plots'],
};

export const DOCUMENT_KINDS: LandDocumentKind[] = [
  'certificate_of_occupancy',
  'survey_plan',
  'deed',
  'architectural_plan',
  'receipt',
  'other',
];

export function kindName(kind: string): string {
  return KIND_NAMES[kind] ?? kind;
}

export function unitName(unit: LandSizeUnit, value: string): string {
  const names = UNIT_NAMES[unit];
  if (!names) {
    return unit;
  }
  return Number(value) === 1 ? names[0] : names[1];
}

export function statedAreaLabel(land: Pick<LandRead, 'size_value' | 'size_unit'>): string {
  const value = land.size_value;
  const unit = land.size_unit;
  if (!value || !unit) {
    return '';
  }
  return `${formatNumber(value)} ${unitName(unit, value)}`;
}

export function valuationLabel(
  land: Pick<LandRead, 'current_value' | 'currency_code' | 'currency_exponent'>,
): string {
  const amount = land.current_value;
  if (amount === null || amount === undefined || !land.currency_code) {
    return '';
  }
  return formatMoney(amount, land.currency_code, land.currency_exponent ?? 2);
}

export function locationLabel(
  land: Pick<LandRead, 'city' | 'state' | 'address'> & Partial<Pick<LandRead, 'country_name'>>,
): string {
  const parts = [land.city, land.state, land.country_name].filter((part): part is string => !!part);
  if (parts.length) {
    return parts.join(', ');
  }
  return land.address ?? '';
}

const COMPACT_SUFFIXES: Record<string, string> = { K: 'k', M: 'm', B: 'bn', T: 'tn' };

/** A short valuation such as ₦6.2m for cards, where the full amount does not fit. */
export function compactValuationLabel(
  land: Pick<LandRead, 'current_value' | 'currency_code' | 'currency_exponent'>,
): string {
  const amount = land.current_value;
  if (amount === null || amount === undefined || !land.currency_code) {
    return '';
  }
  const major = toMajor(amount, land.currency_exponent ?? 2);
  try {
    return new Intl.NumberFormat('en', {
      style: 'currency',
      currency: land.currency_code,
      currencyDisplay: 'narrowSymbol',
      notation: 'compact',
      maximumFractionDigits: 1,
    })
      .format(major)
      .replace(/[KMBT]$/, (suffix) => COMPACT_SUFFIXES[suffix]);
  } catch {
    return valuationLabel(land);
  }
}

/** Change from the purchase price to the newest valuation; both share the land's one currency. */
export function changeSincePurchase(
  land: Pick<LandRead, 'current_value' | 'purchase_amount' | 'valuation_count'>,
): string {
  const current = land.current_value;
  const purchase = land.purchase_amount;
  if (current === null || current === undefined || !purchase || (land.valuation_count ?? 0) < 2) {
    return '';
  }
  const rounded = Math.round(((current - purchase) / purchase) * 1000) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}

/** The address with its town, state and country, for a page subtitle. */
export function fullAddressLabel(
  land: Pick<LandRead, 'address' | 'city' | 'state' | 'country_name'>,
): string {
  return [land.address, land.city, land.state, land.country_name]
    .map((part) => part?.trim())
    .filter((part): part is string => !!part)
    .join(', ');
}

/** The document kinds worth prompting for: every kind except Other. */
export const PROMPTED_KINDS: LandDocumentKind[] = DOCUMENT_KINDS.filter((kind) => kind !== 'other');

/** Short file type badge text, such as PDF or IMG. */
export function fileBadge(contentType: string, filename: string): string {
  if (contentType === 'application/pdf' || filename.toLowerCase().endsWith('.pdf')) {
    return 'PDF';
  }
  if (contentType.startsWith('image/')) {
    return 'IMG';
  }
  return 'FILE';
}
