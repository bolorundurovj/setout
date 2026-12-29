import type { LandBoundary } from '@setout/api-client';
import { ringOf } from './land-geo';

// Wider than most cards: the sides are cropped so the drawing keeps its scale at every card width.
export const THUMB_WIDTH = 450;
export const THUMB_HEIGHT = 180;
const PADDING_X = 100;
const PADDING_Y = 55;

export interface LandThumb {
  /** SVG polygon points, empty without a boundary of three or more points. */
  points: string;
  corners: [number, number][];
  pin: [number, number] | null;
}

/**
 * Fits the boundary and pin into the thumbnail box. Longitude is scaled by the cosine of the
 * latitude so the outline keeps its shape away from the equator.
 */
export function landThumb(
  boundary: LandBoundary | null,
  pin: { lat: number; lon: number } | null,
): LandThumb | null {
  const ring = ringOf(boundary);
  if (ring.length < 3) {
    return pin ? { points: '', corners: [], pin: [THUMB_WIDTH / 2, THUMB_HEIGHT / 2] } : null;
  }
  const meanLat = ring.reduce((sum, [, lat]) => sum + lat, 0) / ring.length;
  const scaleX = Math.cos((meanLat * Math.PI) / 180);
  const flat = ring.map(([lon, lat]) => [lon * scaleX, -lat] as [number, number]);
  const xs = flat.map(([x]) => x);
  const ys = flat.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(Math.max(...xs) - minX, 1e-9);
  const spanY = Math.max(Math.max(...ys) - minY, 1e-9);
  const scale = Math.min(
    (THUMB_WIDTH - PADDING_X * 2) / spanX,
    (THUMB_HEIGHT - PADDING_Y * 2) / spanY,
  );
  const offsetX = (THUMB_WIDTH - spanX * scale) / 2;
  const offsetY = (THUMB_HEIGHT - spanY * scale) / 2;
  const place = ([x, y]: [number, number]): [number, number] => [
    round(offsetX + (x - minX) * scale),
    round(offsetY + (y - minY) * scale),
  ];
  const corners = flat.map(place);
  let pinAt: [number, number] | null = null;
  if (pin) {
    const [x, y] = place([pin.lon * scaleX, -pin.lat]);
    pinAt = [clamp(x, PADDING_X, THUMB_WIDTH - PADDING_X), clamp(y, 34, THUMB_HEIGHT - 4)];
  }
  return { points: corners.map(([x, y]) => `${x},${y}`).join(' '), corners, pin: pinAt };
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
