import type { ItemPriceSeries } from '@setout/api-client';
import { calendarDay } from '../shared/dates';

export const CHART_WIDTH = 600;
export const CHART_HEIGHT = 180;
const PAD_X = 16;
const PAD_Y = 22;

export interface ChartDot {
  key: string;
  x: number;
  y: number;
  rate: number;
  spentOn: string;
}

export interface PriceChart {
  line: string;
  dots: ChartDot[];
}

/** Places each purchase by date (x) and unit rate (y); a single date or rate is centred. */
export function priceChart(series: ItemPriceSeries): PriceChart {
  const points = [...series.points].sort((a, b) => a.spent_on.localeCompare(b.spent_on));
  if (points.length === 0) {
    return { line: '', dots: [] };
  }
  const times = points.map((point) => calendarDay(point.spent_on).getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  const low = series.lowest_price;
  const high = series.highest_price;
  const innerWidth = CHART_WIDTH - PAD_X * 2;
  const innerHeight = CHART_HEIGHT - PAD_Y * 2;

  const dots = points.map((point, index) => {
    const x =
      last === first
        ? CHART_WIDTH / 2
        : PAD_X + ((times[index] - first) / (last - first)) * innerWidth;
    const y =
      high === low
        ? CHART_HEIGHT / 2
        : PAD_Y + (1 - (point.unit_rate - low) / (high - low)) * innerHeight;
    return {
      key: `${point.expense_id}-${index}`,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      rate: point.unit_rate,
      spentOn: point.spent_on,
    };
  });
  const line = dots.length > 1 ? dots.map((dot) => `${dot.x},${dot.y}`).join(' ') : '';
  return { line, dots };
}
