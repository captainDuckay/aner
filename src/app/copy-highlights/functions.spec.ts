import { describe, expect, it } from 'vite-plus/test';
import { createRecord } from '../gedcom/functions';
import { highlightTag } from './constants';
import {
  boxBetween,
  moveWithKey,
  putHighlights,
  readHighlight,
  readHighlights,
  viewAround,
  writeHighlight,
} from './functions';
import { Highlight } from './models';

const box: Highlight = { page: 205, shape: 'box', left: 12.1, top: 30.4, width: 40, height: 8.5 };

describe('a highlight in the file', () => {
  it.each<[string, Highlight]>([
    ['page=205&xywh=percent:12.1,30.4,40,8.5', box],
    ['xywh=percent:12.1,30.4,40,8.5', { ...box, page: 1 }],
    ['page=205&xywh=percent:12.1,30.4,40,8.5&shape=circle', { ...box, shape: 'circle' }],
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
  ])('is not made up from %j', (written) => {
    expect(readHighlight(written)).toBeUndefined();
  });

  it('never reaches outside the page', () => {
    const outside = { ...box, left: 90.04, top: -3, width: 20, height: 0 };
    expect(writeHighlight(outside)).toBe('page=205&xywh=percent:80,0,20,0.3');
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
