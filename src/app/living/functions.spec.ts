import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { findLivingIds } from './functions';

const findLiving = (...lines: readonly string[]) => [
  ...findLivingIds(buildFamilyTree(parseRecords(['0 HEAD', ...lines, '0 TRLR'].join('\n'))), 2026),
];
const born = (date: string) => ['1 BIRT', `2 DATE ${date}`];
const died = (date: string) => ['1 DEAT', `2 DATE ${date}`];

describe('findLivingIds', () => {
  it.each([
    ['born lately', born('1990'), true],
    ['born 110 years ago', born('1916'), true],
    ['born longer ago than anyone lives', born('1915'), false],
    ['born at some point after a year', born('AFT 1900'), true],
    ['born somewhere in a long period', born('BET 1900 AND 1930'), true],
    ['has a wrong date beside the birth', [...born('1990'), '1 RESI', '2 DATE 1890'], true],
    ['seen long ago', ['1 CENS', '2 DATE 1880'], false],
    ['no dates at all', [], true],
    ['died lately', [...born('1950'), ...died('2024')], false],
    ['died without a date', [...born('1950'), '1 DEAT Y'], false],
    ['marked as private', ['1 RESN privacy', ...born('1990')], true],
  ])('%s', (_, lines, isLiving) => {
    expect(findLiving('0 @I1@ INDI', ...lines)).toEqual(isLiving ? ['I1'] : []);
  });

  const parentAndChild = (parent: readonly string[], child: readonly string[]) =>
    findLiving(
      '0 @I1@ INDI',
      ...parent,
      '1 FAMS @F1@',
      '0 @I2@ INDI',
      ...child,
      '1 FAMC @F1@',
      '0 @F1@ FAM',
      '1 WIFE @I1@',
      '1 CHIL @I2@',
    );

  it('knows from the dates of a child how long ago the parent lived', () => {
    expect(parentAndChild([], born('1850'))).toEqual([]);
  });

  it('knows from the death of a mother how long ago the child was born', () => {
    expect(parentAndChild(died('1850'), [])).toEqual([]);
    expect(parentAndChild(died('1980'), [])).toEqual(['I2']);
  });
});
