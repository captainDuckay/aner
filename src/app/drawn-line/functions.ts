import { wholePage } from '../copy-highlights/constants';
import { Bounds, Point, Size } from '../pan-zoom/models';

const headWidth = 0.46;
const longestHead = 0.6;

export const toPagePixels = (points: readonly Point[], { width, height }: Size): readonly Point[] =>
  points.map(({ x, y }) => ({ x: (x / wholePage) * width, y: (y / wholePage) * height }));

export const toPercent = (points: readonly Point[], { width, height }: Size): readonly Point[] =>
  points.map(({ x, y }) => ({ x: (x / width) * wholePage, y: (y / height) * wholePage }));

export const boundsAround = (points: readonly Point[], room: number): Bounds => {
  const [across, down] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [left, top] = [Math.min(...across) - room, Math.min(...down) - room];
  return {
    left,
    top,
    width: Math.max(...across) + room - left,
    height: Math.max(...down) + room - top,
  };
};

const write = (...points: readonly Point[]): string =>
  points.map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');

// A Catmull-Rom curve, which goes through every point, so a point can be moved to where it should be.
export const curveThrough = (points: readonly Point[]): string => {
  const parts = points.slice(1).map((to, index) => {
    const from = points[index];
    const [before, after] = [points[index - 1] ?? from, points[index + 2] ?? to];
    const leaving = { x: from.x + (to.x - before.x) / 6, y: from.y + (to.y - before.y) / 6 };
    const arriving = { x: to.x - (after.x - from.x) / 6, y: to.y - (after.y - from.y) / 6 };
    return `C${write(leaving, arriving, to)}`;
  });
  return `M${write(points[0])}${parts.join('')}`;
};

export const arrowTo = (
  from: Point,
  tip: Point,
  headLength: number,
): { readonly shaft: string; readonly head: string } => {
  const length = Math.hypot(tip.x - from.x, tip.y - from.y) || 1;
  const along = { x: (tip.x - from.x) / length, y: (tip.y - from.y) / length };
  const long = Math.min(headLength, length * longestHead);
  const wide = long * headWidth;
  const base = { x: tip.x - along.x * long, y: tip.y - along.y * long };
  const sides = [1, -1].map((side) => ({
    x: base.x - along.y * wide * side,
    y: base.y + along.x * wide * side,
  }));
  return { shaft: `M${write(from)}L${write(base)}`, head: `M${write(tip, ...sides)}Z` };
};
