import {
  anchorMarginPx,
  chartLimits,
  focusMarginPx,
  legendHeightPx,
  revealMarginPx,
} from './constants';
import { Bounds, Gesture, Point, ScaleLimits, Size, View } from './models';

const clampScale = (scale: number, { smallest, largest }: ScaleLimits): number =>
  Math.min(Math.max(scale, smallest), largest);

const centre = (start: number, length: number, room: number): number => (room - length) / 2 - start;

export const isSameSize = (one: Size | undefined, other: Size | undefined): boolean =>
  one?.width === other?.width && one?.height === other?.height;

export const fitView = (bounds: Bounds, viewport: Size, limits = chartLimits): View => {
  const freeHeight = viewport.height - legendHeightPx;
  const scale = clampScale(
    Math.min(viewport.width / bounds.width, freeHeight / bounds.height, limits.largestFit),
    limits,
  );
  return {
    scale,
    x: centre(bounds.left * scale, bounds.width * scale, viewport.width),
    y: centre(bounds.top * scale, bounds.height * scale, freeHeight),
  };
};

const keepInside = (position: number, length: number): number => {
  const margin = Math.min(anchorMarginPx, length / 2);
  return Math.min(Math.max(position, margin), length - margin);
};

export const startView = (
  bounds: Bounds,
  viewport: Size,
  anchor: Point,
  smallestScale: number,
  limits = chartLimits,
): View => {
  const fitted = fitView(bounds, viewport, limits);
  if (fitted.scale >= smallestScale) return fitted;
  const [width, height] = [bounds.width * smallestScale, bounds.height * smallestScale];
  const freeHeight = viewport.height - legendHeightPx;
  return {
    scale: smallestScale,
    x:
      width <= viewport.width
        ? centre(bounds.left * smallestScale, width, viewport.width)
        : keepInside(viewport.width * anchor.x, viewport.width),
    y:
      height <= freeHeight
        ? centre(bounds.top * smallestScale, height, freeHeight)
        : keepInside(viewport.height * anchor.y, viewport.height),
  };
};

export const zoomAt = (view: View, point: Point, factor: number, limits = chartLimits): View => {
  const scale = clampScale(view.scale * factor, limits);
  const change = scale / view.scale;
  return {
    scale,
    x: point.x - (point.x - view.x) * change,
    y: point.y - (point.y - view.y) * change,
  };
};

export const revealPoint = (view: View, viewport: Size, target: Point): View => {
  const x = view.x + target.x * view.scale;
  const y = view.y + target.y * view.scale;
  const isVisible =
    x > revealMarginPx &&
    x < viewport.width - revealMarginPx &&
    y > revealMarginPx / 2 &&
    y < viewport.height - revealMarginPx / 2;
  return isVisible
    ? view
    : {
        scale: view.scale,
        x: viewport.width / 2 - target.x * view.scale,
        y: viewport.height / 2 - target.y * view.scale,
      };
};

const shiftInside = (start: number, length: number, room: number): number => {
  const end = start + length;
  if (start < focusMarginPx) return focusMarginPx - start;
  return end > room - focusMarginPx
    ? Math.max(room - focusMarginPx - end, focusMarginPx - start)
    : 0;
};

export const revealBox = (view: View, viewport: Size, box: Bounds): View => ({
  scale: view.scale,
  x: view.x + shiftInside(view.x + box.left, box.width, viewport.width),
  y: view.y + shiftInside(view.y + box.top, box.height, viewport.height - legendHeightPx),
});

export const describeGesture = ([first, second = first]: readonly Point[]): Gesture => ({
  centre: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
  spread: Math.hypot(second.x - first.x, second.y - first.y),
});

export const pinch = (view: View, before: Gesture, after: Gesture, limits = chartLimits): View => {
  const factor = before.spread > 0 && after.spread > 0 ? after.spread / before.spread : 1;
  const zoomed = zoomAt(view, before.centre, factor, limits);
  return {
    scale: zoomed.scale,
    x: zoomed.x + after.centre.x - before.centre.x,
    y: zoomed.y + after.centre.y - before.centre.y,
  };
};
