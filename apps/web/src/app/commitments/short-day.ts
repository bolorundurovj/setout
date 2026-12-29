import { calendarDay, formatDay } from '../shared/dates';

const SHORT_DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** A date-only string as '22 Nov' in the current year and '22 Nov 2025' in any other. */
export function shortDay(value: string, today = new Date()): string {
  const day = calendarDay(value);
  return day.getFullYear() === today.getFullYear() ? SHORT_DAY.format(day) : formatDay(value);
}
