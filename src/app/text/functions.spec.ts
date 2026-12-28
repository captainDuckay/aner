import { describe, expect, it } from 'vite-plus/test';
import { joinInWords, normaliseForSearch } from './functions';

describe('normaliseForSearch', () => {
  it('lets a plain keyboard find names with other letters', () => {
    expect(normaliseForSearch('Kjærsgaard Sørensen')).toBe(
      normaliseForSearch('kjaersgård sorensen'),
    );
    expect(normaliseForSearch('Łukasz Weiß')).toBe('lukasz weiss');
  });
});

describe('joinInWords', () => {
  it.each([
    [[], ''],
    [['a'], 'a'],
    [['a', 'b', 'c'], 'a, b and c'],
  ])('joins %j', (parts, text) => {
    expect(joinInWords(parts)).toBe(text);
  });
});
