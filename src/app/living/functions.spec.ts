import { expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { findLivingIds } from './functions';

it('takes someone for living until the tree shows how long ago they lived', () => {
  const records = parseRecords(
    [
      '0 HEAD',
      '0 @I1@ INDI',
      '1 BIRT',
      '2 DATE 1990',
      '0 @I2@ INDI',
      '1 DEAT',
      '2 DATE 2001',
      '0 @I3@ INDI',
      '1 NAME Nobody knows when',
      '0 @I4@ INDI',
      '1 NAME Mother of someone old',
      '1 FAMS @F1@',
      '0 @I5@ INDI',
      '1 BIRT',
      '2 DATE 1850',
      '1 FAMC @F1@',
      '0 @F1@ FAM',
      '1 WIFE @I4@',
      '1 CHIL @I5@',
      '0 TRLR',
    ].join('\n'),
  );
  expect([...findLivingIds(buildFamilyTree(records), 2026)]).toEqual(['I1', 'I3']);
});
