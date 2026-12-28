import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { hideLiving } from './functions';

const records = parseRecords(
  [
    '0 HEAD',
    '1 FILE Exported from the Secret web site',
    '1 _ROOT @I1@',
    '0 @U1@ SUBM',
    '1 NAME Secret submitter',
    '0 @I1@ INDI',
    '1 NAME Secret /Holm/',
    '1 BIRT',
    '2 DATE 1990',
    '1 NOTE @N1@',
    '1 FAMC @F1@',
    '0 @I2@ INDI',
    '1 NAME Hans /Holm/',
    '1 DEAT',
    '2 DATE 2001',
    '1 FAMS @F1@',
    '0 @I3@ INDI',
    '1 NAME Secret mother',
    '1 FAMS @F1@',
    '0 @I4@ INDI',
    '1 NAME Old /Lund/',
    '1 FAMS @F2@',
    '0 @I5@ INDI',
    '1 NAME Ane /Lund/',
    '1 BIRT',
    '2 DATE 1850',
    '1 FAMC @F2@',
    '0 @F1@ FAM',
    '1 HUSB @I2@',
    '1 WIFE @I3@',
    '1 CHIL @I1@',
    '1 MARR',
    '2 PLAC Secret place',
    '0 @F2@ FAM',
    '1 HUSB @I4@',
    '1 CHIL @I5@',
    '0 @N1@ NOTE Secret address',
    '0 TRLR',
  ].join('\n'),
);

describe('hideLiving', () => {
  const written = writeGedcom(hideLiving(records, buildFamilyTree(records), new Date(2026, 0, 1)));

  it('leaves nothing private about the living anywhere in the file', () => {
    expect(written).not.toContain('Secret');
    expect(written).toContain('1 NAME Living /Holm/');
  });

  it('keeps the dead, also those whose children show how long ago they lived', () => {
    expect(written).toContain('Hans /Holm/');
    expect(written).toContain('Old /Lund/');
    expect(written).toContain('Ane /Lund/');
  });
});
