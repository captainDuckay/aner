import { describe, expect, it } from 'vite-plus/test';
import {
  arrowTo,
  boundsAround,
  boundsAroundCurve,
  curveThrough,
  placesAlong,
  toPagePixels,
  toPercent,
} from './functions';

const page = { width: 1000, height: 1400 };

describe('a line on the page', () => {
  it('has the same place in percent and in pixels', () => {
    const points = [{ x: 10, y: 50 }];
    expect(toPagePixels(points, page)).toEqual([{ x: 100, y: 700 }]);
    expect(toPercent(toPagePixels(points, page), page)).toEqual(points);
  });

  it('has room around it, also when it is flat', () => {
    const flat = [10, 50].map((x) => ({ x, y: 20 }));
    expect(boundsAround(flat, 5)).toEqual({ left: 5, top: 15, width: 50, height: 10 });
  });

  it('has room for a bend that reaches further than its points', () => {
    const points = [0, 40, 40, 0].map((y, index) => ({ x: index * 30, y }));
    const lowest = Math.max(...placesAlong(points, 8).map(({ y }) => y));
    const { top, height } = boundsAroundCurve(points, 0);
    expect(lowest).toBeGreaterThan(40);
    expect(top + height).toBeGreaterThanOrEqual(lowest);
  });

  it('goes through every point', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 30, y: 10 },
      { x: 60, y: 0 },
    ];
    expect(curveThrough(points)).toBe(
      'M0.00 0.00C5.00 1.67 20.00 10.00 30.00 10.00C40.00 10.00 55.00 1.67 60.00 0.00',
    );
  });
});

describe('placesAlong', () => {
  it('goes through the same points as the curve', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 30, y: 10 },
      { x: 60, y: 0 },
    ];
    const places = placesAlong(points, 4);
    expect(places).toHaveLength(9);
    expect([places[0], places[4], places[8]]).toEqual(points);
    expect(places[2].y).toBeGreaterThan(5);
  });
});

describe('an arrow', () => {
  it('has its tip at the place it points at', () => {
    const { shaft, head } = arrowTo({ x: 0, y: 0 }, { x: 100, y: 0 }, 10);
    expect(shaft).toBe('M0.00 0.00L90.00 0.00');
    expect(head).toMatch(/^M100\.00 0\.00 /);
  });

  it('keeps some of its shaft when it is short', () => {
    expect(arrowTo({ x: 0, y: 0 }, { x: 10, y: 0 }, 100).shaft).toBe('M0.00 0.00L4.00 0.00');
  });
});
