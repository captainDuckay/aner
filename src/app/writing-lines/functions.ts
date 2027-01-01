import { Point } from '../pan-zoom/models';
import {
  brightnessOfPaper,
  clearestEdge,
  clearInk,
  costOfTurning,
  coveredAbove,
  coveredBelow,
  darkestPaper,
  faintestInk,
  fewLetters,
  haloPx,
  haloSoftnessPx,
  gapBelowWriting,
  highestRowPx,
  letterRows,
  lowestRowPx,
  middleAboveWriting,
  mostBends,
  pullTowardsStroke,
  reachPx,
  rowsPerBend,
  searchedRows,
  smoothedRows,
  stepPx,
  strokeBelowWriting,
  strongestInk,
  surroundingsPx,
  usualRowPx,
  whitest,
} from './constants';
import { GrayPicture, Stroke } from './models';
import { InkAt, Strip } from './types';

const keepWithin = (value: number, smallest: number, largest: number): number =>
  Math.min(Math.max(value, smallest), largest);

const sum = (values: Iterable<number>): number => {
  let total = 0;
  for (const value of values) total += value;
  return total;
};

const distance = (one: Point, other: Point): number => Math.hypot(other.x - one.x, other.y - one.y);

const lengthOf = (points: readonly Point[]): number =>
  sum(points.slice(1).map((point, index) => distance(points[index], point)));

// The same number of steps between all points, however fast the hand moved.
const spreadEvenly = (points: readonly Point[], count: number): readonly Point[] => {
  const step = lengthOf(points) / (count - 1);
  let index = 0;
  let passed = 0;
  return Array.from({ length: count }, (_, position) => {
    const wanted = step * position;
    let part = distance(points[index], points[index + 1]);
    while (index < points.length - 2 && passed + part < wanted) {
      passed += part;
      index += 1;
      part = distance(points[index], points[index + 1]);
    }
    const [from, to] = [points[index], points[index + 1]];
    const share = part > 0 ? keepWithin((wanted - passed) / part, 0, 1) : 0;
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
  });
};

// Least squares with Chebyshev polynomials, which stay exact where ordinary powers do not.
const fitCurve = (values: readonly number[], bends: number): readonly number[] => {
  const termsAt = values.map((_, index) => {
    const at = (2 * index) / (values.length - 1) - 1;
    const terms = [1, at];
    while (terms.length <= bends)
      terms.push(2 * at * terms[terms.length - 1] - terms[terms.length - 2]);
    return terms;
  });
  const size = bends + 1;
  const rows = Array.from({ length: size }, (_, row) => [
    ...Array.from({ length: size }, (__, column) =>
      sum(termsAt.map((terms) => terms[row] * terms[column])),
    ),
    sum(termsAt.map((terms, index) => terms[row] * values[index])),
  ]);
  for (let pivot = 0; pivot < size; pivot += 1) {
    for (let row = 0; row < size; row += 1) {
      if (row === pivot) continue;
      const factor = rows[row][pivot] / rows[pivot][pivot];
      for (let column = pivot; column <= size; column += 1) {
        rows[row][column] -= factor * rows[pivot][column];
      }
    }
  }
  return termsAt.map((terms) =>
    sum(rows.map((row, term) => (row[size] / row[term]) * terms[term])),
  );
};

const smooth = (points: readonly Point[], bends: number): readonly Point[] => {
  const [across, down] = [points.map(({ x }) => x), points.map(({ y }) => y)].map((values) =>
    fitCurve(values, bends),
  );
  return across.map((x, index) => ({ x, y: down[index] }));
};

// Enough points to hold every bend, and few enough to move one by one.
const pick = (points: readonly Point[], bends: number): readonly Point[] => {
  const last = bends + 1;
  return Array.from(
    { length: last + 1 },
    (_, index) => points[Math.round((index / last) * (points.length - 1))],
  );
};

// The line the hand meant to draw, without the shaking.
export const steadyStroke = (stroke: readonly Point[], bends = mostBends): readonly Point[] =>
  pick(smooth(spreadEvenly(stroke, 60), bends), bends);

// Says how much darker a place is than what is around it, so shadows and stains do not count.
const inkIn = ({ width, height, shades }: GrayPicture): InkAt => {
  const line = width + 1;
  const totals = new Uint32Array(line * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let total = 0;
    for (let x = 0; x < width; x += 1) {
      total += shades[y * width + x];
      totals[(y + 1) * line + x + 1] = totals[y * line + x + 1] + total;
    }
  }
  const sample = shades.filter((_, index) => index % 97 === 0).toSorted();
  const paper = sample[Math.floor(sample.length * brightnessOfPaper)] ?? 0;
  return (point) => {
    const [x, y] = [Math.round(point.x), Math.round(point.y)];
    if (x < 0 || y < 0 || x >= width || y >= height) return 0;
    const [left, right] = [Math.max(0, x - surroundingsPx), Math.min(width, x + surroundingsPx)];
    const [top, bottom] = [Math.max(0, y - surroundingsPx), Math.min(height, y + surroundingsPx)];
    const around =
      (totals[bottom * line + right] -
        totals[top * line + right] -
        totals[bottom * line + left] +
        totals[top * line + left]) /
      ((right - left) * (bottom - top));
    return around < paper * darkestPaper
      ? 0
      : keepWithin(around - shades[y * width + x] - faintestInk, 0, strongestInk);
  };
};

const stripAlong = (ink: InkAt, line: readonly Point[], down: Point, reach: number): Strip =>
  line.map(({ x, y }) =>
    Float32Array.from({ length: 2 * reach + 1 }, (_, index) => {
      const away = index - reach;
      return ink({ x: x + down.x * away, y: y + down.y * away });
    }),
  );

// Writing repeats itself from row to row, so it is most like itself when moved by one row.
const findRowHeight = (strip: Strip): number => {
  const columnsAtOnce = 14;
  const likeness = new Float64Array(highestRowPx + 2);
  for (
    let start = 0;
    start === 0 || start + columnsAtOnce <= strip.length;
    start += columnsAtOnce
  ) {
    const columns = strip.slice(start, start + columnsAtOnce);
    const rows = Array.from(columns[0], (_, row) => sum(columns.map((column) => column[row])));
    const average = sum(rows) / rows.length;
    const change = rows.map((row) => row - average);
    const spread = sum(change.map((value) => value ** 2)) / rows.length;
    if (spread < 1) continue;
    for (let by = lowestRowPx - 1; by < likeness.length; by += 1) {
      let total = 0;
      for (let row = 0; row + by < change.length; row += 1) total += change[row] * change[row + by];
      likeness[by] += total / (change.length - by) / spread;
    }
  }
  const enough = 0.6 * Math.max(...likeness.slice(lowestRowPx, highestRowPx));
  const found = likeness.findIndex(
    (value, by) =>
      by >= lowestRowPx &&
      by <= highestRowPx &&
      value > 0 &&
      value >= enough &&
      value >= likeness[by - 1] &&
      value >= likeness[by + 1],
  );
  return found < 0 ? usualRowPx : found;
};

// High where there are letters just above and nothing just below.
const findEdges = (strip: Strip, reach: number, rowPx: number): Strip => {
  const letters = Math.max(3, Math.round(rowPx * letterRows));
  const middle = (strip[0].length - 1) / 2;
  const edges = strip.map((column) => {
    const totals = new Float32Array(column.length + 1);
    column.forEach((ink, row) => (totals[row + 1] = totals[row] + ink));
    return Float32Array.from({ length: 2 * reach + 1 }, (_, index) => {
      const below = middle - reach + index + 1;
      return (2 * totals[below] - totals[below - letters] - totals[below + letters]) / letters;
    });
  });
  const around = Math.max(1, Math.round((smoothedRows * rowPx) / stepPx));
  return edges.map((_, column) => {
    const near = edges.slice(Math.max(0, column - around), column + around + 1);
    return Float32Array.from(
      { length: 2 * reach + 1 },
      (__, row) => sum(near.map((edge) => edge[row])) / near.length,
    );
  });
};

interface Path {
  readonly away: readonly number[];
  readonly clearness: number;
}

// The best way through from the first column to the last, one pixel up or down at a time.
const findPath = (edges: Strip, costOf: (away: number) => number): Path => {
  const count = edges[0].length;
  const middle = (count - 1) / 2;
  const costs = Float32Array.from({ length: count }, (_, row) => costOf(row - middle));
  let best = edges[0].map((edge, row) => edge - costs[row]);
  const cameFrom = edges.slice(1).map((column) => {
    const from = new Int16Array(count);
    best = column.map((edge, row) => {
      let [value, chosen] = [best[row], row];
      for (const next of [row - 1, row + 1]) {
        const turned = (best[next] ?? -Infinity) - costOfTurning;
        if (turned > value) [value, chosen] = [turned, next];
      }
      from[row] = chosen;
      return value + edge - costs[row];
    });
    return from;
  });
  const rows = [best.indexOf(Math.max(...best))];
  for (const from of cameFrom.toReversed()) rows.push(from[rows[rows.length - 1]]);
  rows.reverse();
  return {
    away: rows.map((row) => row - middle),
    clearness: sum(rows.map((row, column) => edges[column][row])) / rows.length,
  };
};

interface Row {
  readonly height: number;
  readonly ink: InkAt;
  readonly down: Point;
  // Where the letters stand, from the left.
  readonly feet: readonly Point[];
  readonly moveBy: (rows: number) => readonly Point[];
}

// Finds the row of writing that a stroke was drawn roughly along. It looks only near the stroke,
// because the next row is just as good a place to end up. Nothing when there is no clear writing.
const findRow = (
  picture: GrayPicture,
  drawn: readonly Point[],
  drawnBelowWriting: number,
): Row | undefined => {
  const isBackwards = (drawn.at(-1)?.x ?? 0) < drawn[0].x;
  const stroke = isBackwards ? drawn.toReversed() : drawn;
  const count = Math.max(8, Math.round(lengthOf(stroke) / stepPx) + 1);
  const hand = smooth(spreadEvenly(stroke, count), mostBends);
  const [start, end] = [hand[0], hand[count - 1]];
  const length = distance(start, end);
  if (length < lowestRowPx) return undefined;
  const down = { x: -(end.y - start.y) / length, y: (end.x - start.x) / length };

  const ink = inkIn(picture);
  const rowPx = findRowHeight(stripAlong(ink, hand, down, reachPx));
  const bends = keepWithin(Math.round(length / rowPx / rowsPerBend), 1, mostBends);
  const reach = Math.round(rowPx * searchedRows);
  const strip = stripAlong(ink, hand, down, reach + Math.ceil(rowPx * letterRows) + 2);
  const path = findPath(
    findEdges(strip, reach, rowPx),
    (away) => pullTowardsStroke * (away / rowPx + drawnBelowWriting) ** 2,
  );
  if (path.clearness < clearestEdge) return undefined;

  const feet = fitCurve(path.away, bends).map((away, index) => ({
    x: hand[index].x + down.x * away,
    y: hand[index].y + down.y * away,
  }));
  const moveBy = (rows: number): readonly Point[] => {
    const points = pick(feet, bends).map(({ x, y }) => ({
      x: x + down.x * rows * rowPx,
      y: y + down.y * rows * rowPx,
    }));
    return isBackwards ? points.toReversed() : points;
  };
  return { height: rowPx, ink, down, feet, moveBy };
};

// Moves a stroke to right under the letters it was drawn below.
export const followWriting = (
  picture: GrayPicture,
  drawn: readonly Point[],
): readonly Point[] | undefined =>
  findRow(picture, drawn, strokeBelowWriting)?.moveBy(gapBelowWriting);

// Moves a stroke to the middle of the letters it was drawn through, and makes it as thick as they
// are tall. The few that reach further up or down can stick out, as on paper.
export const coverWriting = (picture: GrayPicture, drawn: readonly Point[]): Stroke | undefined => {
  const row = findRow(picture, drawn, -middleAboveWriting);
  if (!row) return undefined;
  const highest = Math.round(row.height * coveredAbove.most);
  const strip = stripAlong(row.ink, row.feet, row.down, highest);
  const inked = Array.from(strip[0], (_, place) => sum(strip.map((column) => column[place])));
  // Below its feet is the next row, which can have more ink than this one.
  const most = Math.max(...inked.slice(0, highest + 1));
  const enough = fewLetters * most;
  const middle = inked.indexOf(most);
  const above = inked.findLastIndex((ink, place) => place < middle && ink < enough);
  const below = inked.findIndex((ink, place) => place > middle && ink < enough);
  const rowsAway = (place: number): number => (place - highest) / row.height;
  const top = keepWithin(-rowsAway(above), coveredAbove.least, coveredAbove.most);
  const bottom = keepWithin(
    below < 0 ? coveredBelow.most : rowsAway(below),
    coveredBelow.least,
    coveredBelow.most,
  );
  return {
    points: row.moveBy((bottom - top) / 2),
    thickness: (top + bottom) * row.height,
  };
};

// How bright the paper is, from 0 for black to 1 for white.
export const findPaper = ({ shades }: GrayPicture): number =>
  (shades.toSorted()[Math.floor(shades.length * brightnessOfPaper)] ?? whitest) / whitest;

// How much of a line can be seen at each place, from 0 on the ink and close to it to 255 away from
// it. It fades over a few pixels, so a line gets soft ends around each letter.
export const findRoomBetweenInk = (picture: GrayPicture): Uint8ClampedArray => {
  const { width, height } = picture;
  const ink = inkIn(picture);
  const strongest = 1 + haloPx / haloSoftnessPx;
  const [aside, across] = [1 / haloSoftnessPx, Math.SQRT2 / haloSoftnessPx];
  // With an empty edge all around, so no place lacks a neighbour.
  const line = width + 2;
  const halo = new Float32Array(line * (height + 2));
  const spread = (at: number, back: number): void => {
    halo[at] = Math.max(
      halo[at],
      halo[at - back] - aside,
      halo[at - back * line] - aside,
      halo[at - back * line - 1] - across,
      halo[at - back * line + 1] - across,
    );
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y + 1) * line + x + 1;
      halo[at] = Math.min(1, ink({ x, y }) / clearInk) * strongest;
      spread(at, 1);
    }
  }
  const room = new Uint8ClampedArray(width * height);
  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = width - 1; x >= 0; x -= 1) {
      const at = (y + 1) * line + x + 1;
      spread(at, -1);
      room[y * width + x] = 255 * (1 - halo[at]);
    }
  }
  return room;
};
