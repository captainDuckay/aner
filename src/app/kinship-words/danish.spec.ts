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
    ['male', 2, 3, 'Søn af en fætter eller kusine'],
    ['female', 2, 4, 'Barnebarn af en fætter eller kusine'],
    ['male', 3, 2, 'Mors fætter'],
    ['female', 4, 2, 'Bedsteforælders kusine'],
    ['female', 4, 3, 'Mors grandkusine'],
    ['male', 3, 3, 'Grandfætter'],
    ['female', 4, 6, 'Barnebarn af en fætter eller kusine i 3. led'],
  ] as readonly (readonly [Sex, number, number, string])[])(
    'calls a %s %i up and %i down %s',
    (sex, up, down, expected) => {
      expect(danish.describeRelative(sex, { up, down, side: 'm' })).toBe(expected);
    },
  );

  it('names people whose side of the family is not known', () => {
    const [up, down, side] = [3, 2, ''];
    expect(danish.describeRelative('unknown', { up, down, side })).toBe(
      'Forælders fætter eller kusine',
    );
    expect(danish.describeRelative('unknown', { up: 2, down: 1, side })).toBe('Onkel eller tante');
    expect(danish.describeAncestor('unknown', '??')).toBe('Bedsteforælder');
  });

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
