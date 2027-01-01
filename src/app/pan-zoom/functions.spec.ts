import { describe, expect, it } from 'vite-plus/test';
import { legendHeightPx } from './constants';
import {
  describeGesture,
  fitView,
  pinch,
  revealBox,
  revealPoint,
  startView,
  zoomAt,
} from './functions';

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
    expect(revealPoint(view, viewport, { x: 60, y: 300 })).not.toBe(view);
    expect(revealPoint(view, viewport, { x: 60, y: 300 }, 24)).toBe(view);
  });
});

describe('revealBox', () => {
  const view = { x: 0, y: 0, scale: 1 };
  const card = { width: 200, height: 60 };

  it.each([
    ['stays when the whole card can be seen', { left: 400, top: 300 }, { x: 0, y: 0 }],
    ['moves down for a card above', { left: 400, top: -100 }, { x: 0, y: 124 }],
    ['moves right for a card to the left', { left: -50, top: 300 }, { x: 74, y: 0 }],
    ['moves up for a card under the legend', { left: 400, top: 590 }, { x: 0, y: -74 }],
    ['moves left for a card to the right', { left: 900, top: 300 }, { x: -124, y: 0 }],
  ])('%s', (_, corner, expected) => {
    expect(revealBox(view, roomAboveLegend, { ...card, ...corner })).toEqual({
      scale: 1,
      ...expected,
    });
  });

  it('shows the beginning of something larger than the window', () => {
    const box = { left: 100, top: 300, width: 3000, height: 60 };
    expect(revealBox(view, roomAboveLegend, box).x).toBe(-76);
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
