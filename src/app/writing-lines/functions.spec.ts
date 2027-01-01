import { describe, expect, it } from 'vite-plus/test';
import { Point } from '../pan-zoom/models';
import { coverWriting, findRoomBetweenInk, followWriting, steadyStroke } from './functions';
import { GrayPicture } from './models';

const width = 900;
const height = 420;
const rowPx = 34;
const [firstX, lastX] = [60, 840];

type Bend = (x: number) => number;

const straight: Bend = () => 0;
const tilted: Bend = (x) => (450 - x) * 0.08;
const sShaped: Bend = (x) =>
  1.5 * rowPx * Math.sin((2 * Math.PI * (x - firstX)) / (lastX - firstX));

// Rows of strokes as tall as letters, with spaces between the words, on paper that is darker at
// one side. The same dice every time.
const writeRows = (bend: Bend, ink = 90): GrayPicture => {
  const shades = new Uint8ClampedArray(width * height);
  let dice = 7;
  const roll = () => (dice = (dice * 16_807) % 2_147_483_647) / 2_147_483_647;
  shades.forEach((_, index) => (shades[index] = 205 - (index % width) / 30 + roll() * 12));
  for (let row = 4; row * rowPx < height; row += 1) {
    for (let x = firstX; x < lastX; x += 5) {
      if (roll() < 0.15) continue;
      const tall = roll() < 0.2 ? 20 : 11;
      const deep = roll() < 0.08 ? 8 : 0;
      for (let y = -tall; y < deep; y += 1) {
        const at = Math.round(row * rowPx + bend(x) + y) * width + x;
        for (const place of [at, at + 1]) {
          if (place >= 0 && place < shades.length) shades[place] -= ink;
        }
      }
    }
  }
  return { width, height, shades };
};

const row = 6;
const baseline = (bend: Bend, x: number): number => row * rowPx + bend(x);
// A hand that is never quite where it should be.
const drawAlong = (bend: Bend): readonly Point[] =>
  Array.from({ length: 27 }, (_, index) => {
    const x = firstX + index * 30;
    return { x, y: baseline(bend, x) + 7 + 5 * Math.sin(index * 2.1) };
  });

const furthestFrom = (points: readonly Point[], bend: Bend): number =>
  Math.max(...points.map(({ x, y }) => Math.abs(y - baseline(bend, x))));

describe('followWriting', () => {
  it.each([
    ['straight', straight],
    ['tilted', tilted],
    ['shaped like an S', sShaped],
  ])('finds its place under a row that is %s', (_, bend) => {
    const points = followWriting(writeRows(bend), drawAlong(bend)) ?? [];
    expect(points).toHaveLength(7);
    expect(furthestFrom(points, bend)).toBeLessThan(rowPx * 0.3);
    expect(points[0].x).toBeCloseTo(firstX, -1);
    expect(points.at(-1)?.x).toBeCloseTo(lastX, -1);
  });

  it('can be drawn from right to left', () => {
    const points = followWriting(writeRows(tilted), drawAlong(tilted).toReversed()) ?? [];
    expect(furthestFrom(points, tilted)).toBeLessThan(rowPx * 0.3);
    expect(points[0].x).toBeGreaterThan(points[1].x);
  });

  it('needs only two places on a row that is nearly straight', () => {
    const ends = [firstX, lastX].map((x) => ({ x, y: baseline(tilted, x) + 8 }));
    const points = followWriting(writeRows(tilted), ends) ?? [];
    expect(furthestFrom(points, tilted)).toBeLessThan(rowPx * 0.3);
  });

  it('takes fewer points for a word than for a row', () => {
    const word = drawAlong(straight).slice(3, 7);
    expect(followWriting(writeRows(straight), word)).toHaveLength(3);
  });

  it('finds nothing where nothing is written', () => {
    expect(followWriting(writeRows(straight, 0), drawAlong(straight))).toBeUndefined();
  });
});

describe('coverWriting', () => {
  // Most letters in the picture are 11 pixels tall, and stand on the baseline.
  const middleOfLetters = -5.5;
  const through = (bend: Bend): readonly Point[] =>
    drawAlong(bend).map(({ x, y }) => ({ x, y: y - 7 + middleOfLetters }));

  it.each([
    ['straight', straight],
    ['tilted', tilted],
    ['shaped like an S', sShaped],
  ])('lies over the letters of a row that is %s', (_, bend) => {
    const { points, thickness } = coverWriting(writeRows(bend), through(bend)) ?? {
      points: [],
      thickness: 0,
    };
    expect(points).toHaveLength(7);
    expect(furthestFrom(points, (x) => bend(x) + middleOfLetters)).toBeLessThan(rowPx * 0.3);
    expect(thickness).toBeGreaterThan(11);
    expect(thickness).toBeLessThan(rowPx * 0.8);
  });

  it('does not mind a ruled line between the rows', () => {
    const picture = writeRows(straight, 40);
    const ruledAt = Math.round((row + 0.5) * rowPx) * width;
    picture.shades.fill(60, ruledAt, ruledAt + 2 * width);
    const covered = coverWriting(picture, through(straight));
    const without = coverWriting(writeRows(straight, 40), through(straight));
    expect(covered?.thickness).toBeCloseTo(without?.thickness ?? 0, 0);
    expect(covered?.points[3].y).toBeCloseTo(without?.points[3].y ?? 0, 0);
  });

  it('finds nothing where nothing is written', () => {
    expect(coverWriting(writeRows(straight, 0), through(straight))).toBeUndefined();
  });
});

describe('findRoomBetweenInk', () => {
  const [size, inkAt] = [60, 30];
  const drawStroke = (ink: number): GrayPicture => {
    const shades = new Uint8ClampedArray(size * size).fill(220);
    for (let y = 0; y < size; y += 1) shades[y * size + inkAt] -= ink;
    return { width: size, height: size, shades };
  };
  const acrossMiddle = (picture: GrayPicture): readonly number[] => {
    const start = (size / 2) * size;
    return Array.from(findRoomBetweenInk(picture).slice(start, start + size));
  };

  it('leaves paper on both sides of a stroke, and ends softly', () => {
    const room = acrossMiddle(drawStroke(120));
    expect(room[inkAt]).toBe(0);
    for (const side of [-1, 1]) {
      const away = [1, 2, 3, 4].map((by) => room[inkAt + side * by]);
      expect(away[0]).toBe(0);
      expect(away[1]).toBeGreaterThan(away[0]);
      expect(away[2]).toBeGreaterThan(away[1]);
      expect(away[3]).toBe(255);
    }
  });

  it('does not mind the grain of the paper', () => {
    expect(new Set(acrossMiddle(drawStroke(8)))).toEqual(new Set([255]));
  });
});

describe('steadyStroke', () => {
  it('takes the shaking out, and keeps the shape', () => {
    const points = steadyStroke(drawAlong(sShaped));
    expect(points).toHaveLength(7);
    expect(furthestFrom(points, sShaped)).toBeLessThan(rowPx * 0.5);
  });
});
