import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { findLivingIds } from '../living/functions';
import { findAnniversaries } from './functions';

const tree = buildFamilyTree(
  parseRecords(`0 HEAD
0 @I1@ INDI
1 NAME Clara /Linden/
1 BIRT
2 DATE 3 JAN 1992
1 FAMC @F1@
0 @I2@ INDI
1 NAME Jonas /Linden/
1 BIRT
2 DATE 20 JAN 1961
1 FAMS @F1@
0 @I3@ INDI
1 NAME Moira /Keane/
1 BIRT
2 DATE MAR 1964
1 FAMS @F1@
0 @I4@ INDI
1 NAME Peder /Linden/
1 BIRT
2 DATE 31 DEC 1876
1 DEAT
2 DATE 2 JAN 1931
0 @I5@ INDI
1 NAME Karen /Lund/
1 BIRT
2 DATE 30 DEC 1851
1 DEAT Y
0 @F1@ FAM
1 HUSB @I2@
1 WIFE @I3@
1 CHIL @I1@
1 MARR
2 DATE 28 DEC 1986
0 TRLR`),
);

const find = (day: Date) =>
  findAnniversaries(tree, new Set(['I4']), findLivingIds(tree, day.getFullYear()), day).map(
    ({ person, text, date }) =>
      `${date.getDate()}/${date.getMonth() + 1} ${person.givenName} ${text}`,
  );

describe('findAnniversaries', () => {
  it('looks a month ahead, also into the new year', () => {
    expect(find(new Date(2026, 11, 28, 23, 30))).toEqual([
      '28/12 Jonas and Moira Keane were married 40 years ago',
      '31/12 Peder was born 150 years ago',
      '3/1 Clara turns 35',
      '20/1 Jonas turns 66',
    ]);
  });

  it('mentions the dead only when the number is round', () => {
    expect(find(new Date(2027, 11, 28)).join()).not.toContain('Peder');
    expect(find(new Date(2051, 11, 28))).toContain('30/12 Karen was born 200 years ago');
  });
});
