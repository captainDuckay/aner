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

type Bend = readonly [from: Point, leaving: Point, arriving: Point, to: Point];

// A Catmull-Rom curve, which goes through every point, so a point can be moved to where it should be.
const bendsThrough = (points: readonly Point[]): readonly Bend[] =>
  points.slice(1).map((to, index) => {
    const from = points[index];
    const [before, after] = [points[index - 1] ?? from, points[index + 2] ?? to];
    const leaving = { x: from.x + (to.x - before.x) / 6, y: from.y + (to.y - before.y) / 6 };
    const arriving = { x: to.x - (after.x - from.x) / 6, y: to.y - (after.y - from.y) / 6 };
    return [from, leaving, arriving, to];
  });

export const curveThrough = (points: readonly Point[]): string =>
  `M${write(points[0])}${bendsThrough(points)
    .map(([, ...bend]) => `C${write(...bend)}`)
    .join('')}`;

// Between its points the curve can reach further out than they do, but never past what it is bent by.
export const boundsAroundCurve = (points: readonly Point[], room: number): Bounds =>
  boundsAround(bendsThrough(points).flat(), room);

const placeOn = (bend: Bend, at: number): Point => {
  const shares = [(1 - at) ** 3, 3 * at * (1 - at) ** 2, 3 * at ** 2 * (1 - at), at ** 3];
  return {
    x: bend.reduce((x, point, index) => x + point.x * shares[index], 0),
    y: bend.reduce((y, point, index) => y + point.y * shares[index], 0),
  };
};

// Places along the same curve, as many between all points.
export const placesAlong = (points: readonly Point[], perBend: number): readonly Point[] => [
  points[0],
  ...bendsThrough(points).flatMap((bend) =>
    Array.from({ length: perBend }, (_, index) => placeOn(bend, (index + 1) / perBend)),
  ),
];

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
