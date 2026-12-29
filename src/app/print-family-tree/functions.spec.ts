import { expect, test } from 'vite-plus/test';
import { countAncestors } from './functions';

test('counts the ancestors of every generation together', () => {
  expect(countAncestors(1)).toBe(2);
  expect(countAncestors(4)).toBe(2 + 4 + 8 + 16);
  expect(countAncestors(6)).toBe(126);
});
