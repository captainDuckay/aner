import { describe, expect, it } from 'vite-plus/test';
import { Sex } from '../family-tree/types';
import { danish } from './danish';

describe('danish kinship words', () => {
  it.each([
    ['male', 'f', 'Far'],
    ['female', 'fm', 'Farmor'],
    ['male', 'mf', 'Morfar'],
    ['female', 'ffm', 'Oldemor'],
    ['male', 'ffmf', 'Tipoldefar'],
    ['male', 'ffmff', '2× tipoldefar'],
  ] as const)('calls a %s at %s %s', (sex, path, expected) => {
    expect(danish.describeAncestor(sex, path)).toBe(expected);
  });

  it.each([
    ['female', 0, 1, 'Datter'],
    ['male', 0, 2, 'Barnebarn'],
    ['male', 0, 3, 'Oldebarn'],
    ['female', 0, 4, 'Tipoldebarn'],
    ['female', 1, 1, 'Søster'],
    ['male', 1, 2, 'Nevø'],
    ['male', 1, 3, 'Søskendes barnebarn'],
    ['male', 2, 1, 'Morbror'],
    ['female', 3, 1, 'Grandtante'],
    ['male', 4, 1, 'Oldeonkel'],
    ['female', 2, 2, 'Kusine'],
    ['male', 2, 3, 'Fætter, forskudt 1 generation'],
    ['male', 3, 3, 'Grandfætter'],
    ['female', 4, 6, 'Kusine i 3. led, forskudt 2 generationer'],
  ] as readonly (readonly [Sex, number, number, string])[])(
    'calls a %s %i up and %i down %s',
    (sex, up, down, expected) => {
      expect(danish.describeRelative(sex, { up, down, side: 'm' })).toBe(expected);
    },
  );

  it('names the generations', () => {
    expect([1, 2, 3, 4, 5].map(danish.describeGeneration)).toEqual([
      'Forældre',
      'Bedsteforældre',
      'Oldeforældre',
      'Tipoldeforældre',
      '2× tipoldeforældre',
    ]);
  });
});
