import { describe, expect, it } from 'vitest';
import { computeRadarPoints } from './FourDimensionRadar';

describe('computeRadarPoints', () => {
  it('places 100% scores on outer compass tips', () => {
    const pts = computeRadarPoints(
      { education: 100, social: 100, livelihood: 100, health: 100 },
      100,
      100,
      80,
    );
    expect(pts).toEqual([
      { x: 100, y: 20 },
      { x: 180, y: 100 },
      { x: 100, y: 180 },
      { x: 20, y: 100 },
    ]);
  });

  it('clamps out-of-range values between 0 and 100', () => {
    const pts = computeRadarPoints(
      { education: 150, social: -10, livelihood: 50, health: 0 },
      100,
      100,
      80,
    );
    expect(pts[0].y).toBe(20);
    expect(pts[1].x).toBe(100);
    expect(pts[2].y).toBe(140);
    expect(pts[3].x).toBe(100);
  });
});
