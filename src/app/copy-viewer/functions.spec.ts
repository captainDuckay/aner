import { describe, expect, it } from 'vite-plus/test';
import { Highlight } from '../copy-highlights/models';
import { findStartBounds, highlightsOn } from './functions';

const highlight: Highlight = { page: 2, shape: 'box', left: 20, top: 40, width: 50, height: 20 };

describe('highlightsOn', () => {
  it('keeps the number each highlight has in the file', () => {
    const highlights = [{ ...highlight, page: 1 }, highlight, { ...highlight, left: 0 }];
    expect(highlightsOn(highlights, 2).map(({ index }) => index)).toEqual([1, 2]);
    expect(highlightsOn(highlights, 3)).toEqual([]);
  });
});

describe('findStartBounds', () => {
  it('follows the shape of the page', () => {
    const bounds = findStartBounds(highlight, { width: 1000, height: 1400 });
    expect(Object.values(bounds).map(Math.round)).toEqual([50, 476, 800, 448]);
  });
});
