import { describe, expect, it } from 'vite-plus/test';
import { createRecord } from '../gedcom/functions';
import { highlightTag } from './constants';
import {
  boxBetween,
  isOnPage,
  moveLine,
  moveLineWithKey,
  raiseLine,
  movePoint,
  moveWithKey,
  putHighlights,
  readHighlight,
  readHighlights,
  viewAround,
  writeHighlight,
} from './functions';
import { Highlight, HighlightedArea, HighlightedLine } from './types';

const box: HighlightedArea = {
  page: 205,
  shape: 'box',
  left: 12.1,
  top: 30.4,
  width: 40,
  height: 8.5,
};

const at = (...points: readonly (readonly [number, number])[]) =>
  points.map(([x, y]) => ({ x, y }));
const underline: HighlightedLine = {
  page: 205,
  shape: 'underline',
  points: at([10, 30.25], [30, 29], [50, 31]),
};
const highlighter: HighlightedLine = {
  page: 205,
  shape: 'highlighter',
  points: at([10, 30.25], [30, 29]),
  thickness: 2.4,
};
const arrow: HighlightedLine = { page: 1, shape: 'arrow', points: at([60, 50], [40, 45.5]) };

describe('a highlight in the file', () => {
  it.each<[string, Highlight]>([
    ['page=205&xywh=percent:12.1,30.4,40,8.5', box],
    ['xywh=percent:12.1,30.4,40,8.5', { ...box, page: 1 }],
    ['page=205&xywh=percent:12.1,30.4,40,8.5&shape=circle', { ...box, shape: 'circle' }],
    ['page=205&points=percent:10,30.25,30,29,50,31&shape=underline', underline],
    ['page=205&points=percent:10,30.25,30,29&shape=highlighter&thickness=2.4', highlighter],
    ['points=percent:60,50,40,45.5&shape=arrow', arrow],
  ])('is written and read as %s', (written, highlight) => {
    expect(writeHighlight(highlight)).toBe(written);
    expect(readHighlight(written)).toEqual(highlight);
  });

  it.each([
    [''],
    ['page=205'],
    ['xywh=12,30,40,8'],
    ['xywh=percent:12,30,40'],
    ['xywh=percent:12,30,0,8'],
    ['xywh=percent:80,30,40,8'],
    ['xywh=percent:1.2.3,30,40,8'],
    ['page=0&xywh=percent:12,30,40,8'],
    ['page=two&xywh=percent:12,30,40,8'],
    ['page=1&page=2&xywh=percent:12,30,40,8'],
    ['xywh=percent:12,30,40,8&shape=arrow'],
    ['xywh=percent:12,30,40,8&shape=circle&turned=45'],
    ['points=percent:12,30,40,8'],
    ['points=percent:12,30,40,8&shape=box'],
    ['points=percent:12,30,40&shape=underline'],
    ['points=percent:12,30&shape=underline'],
    ['points=percent:12,30,12,30&shape=underline'],
    ['points=percent:12,30,120,8&shape=underline'],
    ['points=percent:12,30,40,8,50,9&shape=arrow'],
    ['points=percent:12,30,40,8&shape=arrow&head=round'],
    ['points=percent:12,30,40,8&shape=arrow&thickness=2'],
    ['points=percent:12,30,40,8&shape=highlighter'],
    ['points=percent:12,30,40,8&shape=highlighter&thickness=0'],
    ['points=percent:12,30,40,8&shape=highlighter&thickness=101'],
    ['points=percent:12,30,40,8&shape=highlighter&thickness=2&colour=green'],
  ])('is not made up from %j', (written) => {
    expect(readHighlight(written)).toBeUndefined();
  });

  it('never reaches outside the page', () => {
    const outside = { ...box, left: 90.04, top: -3, width: 20, height: 0 };
    expect(writeHighlight(outside)).toBe('page=205&xywh=percent:80,0,20,0.3');
  });

  it('keeps every point of a line on the page', () => {
    const outside = { ...arrow, points: at([-4, 50.126], [40, 101]) };
    expect(writeHighlight(outside)).toBe('points=percent:0,50.13,40,100&shape=arrow');
  });

  it('is not on the page when it could not be read again', () => {
    const wanted = [
      { ...arrow, points: at([10.001, 50], [10.004, 50]) },
      { ...arrow, page: 1.5 },
      { ...box, width: 0 },
    ];
    expect(wanted.map(isOnPage)).toEqual([false, false, false]);
  });

  it('writes a highlighter again when only its thickness is new', () => {
    const link = createRecord('OBJE', '', [
      createRecord(highlightTag, writeHighlight(highlighter)),
    ]);
    const thicker = { ...highlighter, thickness: 3.126 };
    expect(readHighlights(putHighlights(link, [thicker]))).toEqual([
      { ...highlighter, thickness: 3.13 },
    ]);
  });

  it('replaces the ones before, and leaves what it cannot read', () => {
    const newer = 'page=3&xywh=percent:1,2,3,4&shape=arrow';
    const link = createRecord('OBJE', '', [
      createRecord('FILE', 'book.pdf'),
      createRecord(highlightTag, writeHighlight(box)),
      createRecord(highlightTag, newer),
    ]);
    const values = putHighlights(link, [{ ...box, page: 7 }]).children.map(({ value }) => value);
    expect(values).toEqual(['book.pdf', newer, 'page=7&xywh=percent:12.1,30.4,40,8.5']);
  });

  it('keeps the lines of those that did not change, with what is under each of them', () => {
    const lines = ['First', 'Second'].map((note) =>
      createRecord(highlightTag, 'xywh=percent:10,20,0.2,0.2', [createRecord('NOTE', note)]),
    );
    const link = createRecord('OBJE', '', lines);
    expect(putHighlights(link, [...readHighlights(link), box]).children).toEqual([
      ...lines,
      createRecord(highlightTag, writeHighlight(box)),
    ]);
  });
});

describe('drawing a highlight', () => {
  it('goes in every direction, and stops at the edge', () => {
    const expected = { left: 10, top: 20, width: 90, height: 30 };
    expect(boxBetween({ x: 10, y: 20 }, { x: 120, y: 50 })).toEqual(expected);
    expect(boxBetween({ x: 120, y: 50 }, { x: 10, y: 20 })).toEqual(expected);
  });

  it('is not a click', () => {
    expect(boxBetween({ x: 10, y: 20 }, { x: 10.2, y: 20.1 })).toBeUndefined();
  });

  it('can be done with the keys', () => {
    expect(moveWithKey(box, 'ArrowRight', false)).toMatchObject({ left: 13.1, width: 40 });
    expect(moveWithKey(box, 'ArrowDown', true)).toMatchObject({ top: 30.4, height: 9.5 });
    expect(moveWithKey({ ...box, left: 60 }, 'ArrowRight', true)).toMatchObject({
      left: 60,
      width: 40,
    });
    expect(moveWithKey(box, 'Enter', false)).toBeUndefined();
  });
});

describe('correcting a line', () => {
  it('moves all of it, and stops at the edge without changing its shape', () => {
    const { points } = moveLine(underline, { x: 70, y: -2 });
    expect(points).toEqual(at([60, 28.25], [80, 27], [100, 29]));
  });

  it('bends it at one point', () => {
    const { points } = movePoint(underline, 1, { x: 31, y: 27 });
    expect(points).toEqual(at([10, 30.25], [31, 27], [50, 31]));
  });

  it('leaves out the points an end is moved past', () => {
    expect(movePoint(underline, 2, { x: 20, y: 30 }).points).toEqual(at([10, 30.25], [20, 30]));
    expect(movePoint(underline, 0, { x: 40, y: 30 }).points).toEqual(at([40, 30], [50, 31]));
  });

  it('never makes it too short to see', () => {
    expect(movePoint(arrow, 1, { x: 60, y: 50 })).toBe(arrow);
    const loop = { ...underline, points: at([10, 30], [40, 30], [10, 30]) };
    expect(movePoint(loop, 1, { x: 10, y: 30 })).toBe(loop);
  });

  it('can be done with the keys', () => {
    expect(moveLineWithKey(arrow, 'ArrowUp', undefined)?.points).toEqual(at([60, 49], [40, 44.5]));
    expect(moveLineWithKey(arrow, 'ArrowLeft', 1)?.points).toEqual(at([60, 50], [39, 45.5]));
    expect(moveLineWithKey(arrow, 'Enter', 1)).toBeUndefined();
  });
});

describe('raising a line', () => {
  const page = { width: 1000, height: 500 };
  const line = (...points: readonly (readonly [number, number])[]): HighlightedLine => ({
    page: 1,
    shape: 'underline',
    points: at(...points),
  });

  it('goes straight up, whichever way it was drawn', () => {
    expect(raiseLine(line([10, 50], [40, 50]), 10, page).points).toEqual(at([10, 48], [40, 48]));
    expect(raiseLine(line([40, 50], [10, 50]), 10, page).points).toEqual(at([40, 48], [10, 48]));
  });

  it('goes straight up when it ends where it starts', () => {
    const loop = line([10, 50], [40, 60], [10, 50]);
    expect(raiseLine(loop, 10, page).points).toEqual(at([10, 48], [40, 58], [10, 48]));
  });

  it('goes away from the writing when it is tilted, and keeps its shape', () => {
    const tilted = line([10, 50], [25, 53], [50, 30]);
    const { points } = raiseLine(tilted, -10, page);
    const moved = points.map(({ x, y }, index) => ({
      x: x - tilted.points[index].x,
      y: y - tilted.points[index].y,
    }));
    for (const { x, y } of moved) {
      expect(x).toBeCloseTo(0.24, 1);
      expect(y).toBeCloseTo(1.94, 1);
    }
  });
});

describe('viewAround', () => {
  it('shows a small highlight with the page around it', () => {
    expect(viewAround({ left: 45, top: 50, width: 10, height: 2 })).toEqual({
      left: 25,
      top: 36,
      width: 50,
      height: 30,
    });
  });

  it('stays on the page', () => {
    expect(viewAround({ left: 0, top: 97, width: 90, height: 3 })).toEqual({
      left: 0,
      top: 70,
      width: 100,
      height: 30,
    });
  });
});
