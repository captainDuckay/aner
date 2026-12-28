import { describe, expect, it } from 'vite-plus/test';
import { legendHeightPx } from './constants';
import { describeGesture, pinch, fitView, revealPoint, startView, zoomAt } from './functions';

const viewport = { width: 1000, height: 600 };
const roomAboveLegend = { width: 1000, height: 600 + legendHeightPx };

describe('pan and zoom', () => {
  it('fits the whole chart in the middle', () => {
    const view = fitView({ left: -500, top: -300, width: 2000, height: 1200 }, roomAboveLegend);
    expect(view).toEqual({ scale: 0.5, x: 250, y: 150 });
  });

  it('starts at a readable size when the whole chart would be too small', () => {
    const bounds = { left: 0, top: -3000, width: 2000, height: 6000 };
    expect(startView(bounds, viewport, { x: 0.2, y: 0.5 }, 0.8)).toEqual({
      scale: 0.8,
      x: 200,
      y: 300,
    });
  });

  it('centres a chart that is only too wide between top and legend', () => {
    const bounds = { left: -2000, top: -400, width: 4000, height: 500 };
    expect(startView(bounds, roomAboveLegend, { x: 0.5, y: 0.8 }, 0.8)).toEqual({
      scale: 0.8,
      x: 500,
      y: 420,
    });
  });

  it('keeps the point under the pointer still while zooming', () => {
    const view = { scale: 1, x: 40, y: 20 };
    const zoomed = zoomAt(view, { x: 300, y: 200 }, 2);
    expect((300 - zoomed.x) / zoomed.scale).toBe(300 - view.x);
    expect((200 - zoomed.y) / zoomed.scale).toBe(200 - view.y);
  });

  it('only moves when the target is out of sight', () => {
    const view = { scale: 1, x: 0, y: 0 };
    expect(revealPoint(view, viewport, { x: 500, y: 300 })).toBe(view);
    expect(revealPoint(view, viewport, { x: 5000, y: 300 }).x).toBe(-4500);
  });
});

describe('pinch', () => {
  it('keeps what is under the fingers under the fingers', () => {
    const view = { x: 10, y: 20, scale: 1 };
    const before = describeGesture([
      { x: 100, y: 100 },
      { x: 200, y: 100 },
    ]);
    const after = describeGesture([
      { x: 90, y: 130 },
      { x: 290, y: 130 },
    ]);
    const next = pinch(view, before, after);
    expect(next.scale).toBe(2);
    const place = (before.centre.x - view.x) / view.scale;
    expect(next.x + place * next.scale).toBeCloseTo(after.centre.x);
  });
});
