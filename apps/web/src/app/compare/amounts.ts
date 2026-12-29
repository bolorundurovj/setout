import { formatAmount } from '../budget/money';
import { currencySymbol } from '../ui/currency-pill.component';

/** A whole amount with its currency symbol, such as ₦150,000 or −₦107,500. */
export function symbolAmount(minor: number, code: string, exponent: number): string {
  const sign = minor < 0 ? '\u2212' : '';
  return `${sign}${currencySymbol(code)}${formatAmount(Math.abs(minor), exponent)}`;
}

/** Spent as a share of the budget, or null without a budget. */
export function usedPercent(budgeted: number, spent: number): number | null {
  return budgeted > 0 ? (spent / budgeted) * 100 : null;
}

/** The meter tone for a share of the budget: over budget, near it (90% or more), or neither. */
export function usedTone(percent: number | null): 'over' | 'near' | '' {
  if (percent === null) {
    return '';
  }
  if (percent > 100) {
    return 'over';
  }
  return percent >= 90 ? 'near' : '';
}
