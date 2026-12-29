import type { LandBoundary } from '@setout/api-client';
import { THUMB_HEIGHT, THUMB_WIDTH, landThumb } from './land-thumb';

const SQUARE: LandBoundary = {
  type: 'Polygon',
  coordinates: [
    [
      [3.3, 6.5],
      [3.301, 6.5],
      [3.301, 6.501],
      [3.3, 6.501],
      [3.3, 6.5],
    ],
  ],
};

describe('landThumb', () => {
  it('returns nothing without a boundary or pin', () => {
    expect(landThumb(null, null)).toBeNull();
  });

  it('centres a pin without a boundary', () => {
    expect(landThumb(null, { lat: 6.5, lon: 3.3 })).toEqual({
      points: '',
      corners: [],
      pin: [THUMB_WIDTH / 2, THUMB_HEIGHT / 2],
    });
  });

  it('fits the boundary inside the box with north at the top', () => {
    const thumb = landThumb(SQUARE, null);
    expect(thumb?.corners.length).toBe(4);
    for (const [x, y] of thumb?.corners ?? []) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(THUMB_WIDTH);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(THUMB_HEIGHT);
    }
    const [south] = thumb?.corners ?? [];
    const north = thumb?.corners[2];
    expect(north?.[1]).toBeLessThan(south[1]);
  });

  it('places the pin inside the drawn boundary', () => {
    const thumb = landThumb(SQUARE, { lat: 6.5005, lon: 3.3005 });
    const xs = thumb?.corners.map(([x]) => x) ?? [];
    const ys = thumb?.corners.map(([, y]) => y) ?? [];
    expect(thumb?.pin?.[0]).toBeGreaterThan(Math.min(...xs));
    expect(thumb?.pin?.[0]).toBeLessThan(Math.max(...xs));
    expect(thumb?.pin?.[1]).toBeGreaterThan(Math.min(...ys));
    expect(thumb?.pin?.[1]).toBeLessThan(Math.max(...ys));
  });
});
