import { describe, expect, it } from 'vite-plus/test';
import { joinInWords } from './functions';

describe('joinInWords', () => {
  it.each([
    [[], ''],
    [['a'], 'a'],
    [['a', 'b', 'c'], 'a, b and c'],
  ])('joins %j', (parts, text) => {
    expect(joinInWords(parts)).toBe(text);
  });
});
