import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { findTwice } from './functions';

const findIn = (...lines: readonly string[]) =>
  findTwice(buildFamilyTree(parseRecords(lines.join('\n')))).map((pair) =>
    pair.map(({ id }) => id),
  );

describe('findTwice', () => {
  it('finds the same name and the same day, however the name is spelt', () => {
    expect(
      findIn(
        '0 @I1@ INDI\n1 NAME Christen /Jensen/\n1 BIRT\n2 DATE 4 MAR 1840',
        '0 @I2@ INDI\n1 NAME Kristen /Jenssen/\n1 BIRT\n2 DATE 4 MAR 1840',
      ),
    ).toEqual([['I1', 'I2']]);
  });

  it('needs more than a name and a year', () => {
    expect(
      findIn(
        '0 @I1@ INDI\n1 NAME Jens /Hansen/\n1 BIRT\n2 DATE 1840',
        '0 @I2@ INDI\n1 NAME Jens /Hansen/\n1 BIRT\n2 DATE 1840',
      ),
    ).toEqual([]);
  });

  it('does not mistake a child named after one who died', () => {
    expect(
      findIn(
        '0 @I1@ INDI\n1 NAME Hans /Holm/\n1 FAMS @F1@',
        '0 @I2@ INDI\n1 NAME Ane /Friis/\n1 FAMS @F1@',
        '0 @I3@ INDI\n1 NAME Jens /Holm/\n1 DEAT\n2 DATE 1841\n1 FAMC @F1@',
        '0 @I4@ INDI\n1 NAME Jens /Holm/\n1 BIRT\n2 DATE 1843\n1 FAMC @F1@',
        '0 @I5@ INDI\n1 NAME Karen /Holm/\n1 FAMC @F1@',
        '0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I2@\n1 CHIL @I3@\n1 CHIL @I4@\n1 CHIL @I5@',
      ),
    ).toEqual([]);
  });

  it('finds two husbands of the same wife', () => {
    expect(
      findIn(
        '0 @I1@ INDI\n1 NAME Hans /Holm/\n1 BIRT\n2 DATE 1840\n1 FAMS @F1@',
        '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 BIRT\n2 DATE 7 JUN 1840\n1 FAMS @F2@',
        '0 @I3@ INDI\n1 NAME Ane /Friis/\n1 FAMS @F1@\n1 FAMS @F2@',
        '0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I3@',
        '0 @F2@ FAM\n1 HUSB @I2@\n1 WIFE @I3@',
      ),
    ).toEqual([['I1', 'I2']]);
  });

  it('finds a longer name in the same place in the family', () => {
    expect(
      findIn(
        '0 @I1@ INDI\n1 NAME Hans /Holm/\n1 FAMS @F1@',
        '0 @I2@ INDI\n1 NAME Hans Peter /Holm/\n1 FAMS @F2@',
        '0 @I3@ INDI\n1 NAME Ane /Friis/\n1 FAMS @F1@\n1 FAMS @F2@',
        '0 @I4@ INDI\n1 NAME Sara /Holm/\n1 BIRT\n2 DATE 1871\n1 FAMC @F1@',
        '0 @I5@ INDI\n1 NAME Sara Marie /Holm/\n1 BIRT\n2 DATE 1871\n1 FAMC @F1@',
        '0 @I6@ INDI\n1 NAME Marie /Holm/\n1 BIRT\n2 DATE 1871\n1 FAMC @F1@',
        '0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I3@\n1 CHIL @I4@\n1 CHIL @I5@\n1 CHIL @I6@',
        '0 @F2@ FAM\n1 HUSB @I2@\n1 WIFE @I3@',
      ),
    ).toEqual([
      ['I1', 'I2'],
      ['I4', 'I5'],
    ]);
  });

  it('finds the two fathers a merged child was left with', () => {
    expect(
      findIn(
        '0 @I1@ INDI\n1 NAME Jens /Holm/\n1 FAMC @F1@\n1 FAMC @F2@',
        '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 FAMS @F1@',
        '0 @I3@ INDI\n1 NAME Hans Peter /Holm/\n1 FAMS @F2@',
        '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
        '0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I1@',
      ),
    ).toEqual([['I2', 'I3']]);
  });
});
