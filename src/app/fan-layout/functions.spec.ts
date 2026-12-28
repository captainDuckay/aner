import { describe, expect, it } from 'vite-plus/test';
import { averageGlyphWidth, fanAngle } from './constants';
import { sectorOf, shorten } from './functions';

describe('sectorOf', () => {
  it('puts the father’s side left, the mother’s side right, and fills the fan', () => {
    expect(sectorOf('f')).toMatchObject({ startAngle: -fanAngle / 2, endAngle: 0 });
    expect(sectorOf('m')).toMatchObject({ startAngle: 0, endAngle: fanAngle / 2 });
    expect(sectorOf('mmm').endAngle).toBe(fanAngle / 2);
  });
});

describe('shorten', () => {
  it('cuts a name that does not fit and drops one that has no room at all', () => {
    expect(shorten('Margrethe Holm', 50, 10)).toBe('Margreth…');
    expect(shorten('Margrethe Holm', 5, 10)).toBe('');
  });

  it('keeps a text that fits exactly', () => {
    const text = 'c. 1894 – 1957';
    for (let room = 60; room < 120; room++) {
      expect(shorten(text, room, room / (text.length * averageGlyphWidth))).toBe(text);
    }
  });
});
