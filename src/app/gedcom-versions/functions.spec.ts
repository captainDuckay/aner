import { describe, expect, it } from 'vite-plus/test';
import { parseRecords, writeGedcom } from '../gedcom/functions';

const inVersion = (version: string, lines: string): string => {
  const [head] = parseRecords(`0 HEAD\n1 GEDC\n2 VERS ${version}`);
  const text = writeGedcom([head, ...parseRecords(`0 @I1@ INDI\n${lines}`)]);
  return text.slice(text.indexOf('INDI\n') + 5).trimEnd();
};

const pairs: readonly (readonly [string, string, string])[] = [
  ['a kind of name', '1 NAME A /B/\n2 TYPE married', '1 NAME A /B/\n2 TYPE MARRIED'],
  [
    'a kind of name in own words',
    '1 NAME A /B/\n2 TYPE Stage name',
    '1 NAME A /B/\n2 TYPE OTHER\n3 PHRASE Stage name',
  ],
  ['a kind of parents', '1 FAMC @F1@\n2 PEDI foster', '1 FAMC @F1@\n2 PEDI FOSTER'],
  ['doubt about parents', '1 FAMC @F1@\n2 STAT challenged', '1 FAMC @F1@\n2 STAT CHALLENGED'],
  ['a godparent', '1 ASSO @I2@\n2 RELA Godparent', '1 ASSO @I2@\n2 ROLE GODP'],
  [
    'a tie in own words',
    '1 ASSO @I2@\n2 RELA Jedi master',
    '1 ASSO @I2@\n2 ROLE OTHER\n3 PHRASE Jedi master',
  ],
  ['a date in words', '1 BIRT\n2 DATE (at harvest)', '1 BIRT\n2 DATE\n3 PHRASE at harvest'],
  [
    'a date with its words',
    '1 BIRT\n2 DATE INT 1850 (at harvest)',
    '1 BIRT\n2 DATE 1850\n3 PHRASE at harvest',
  ],
  ['a year before our era', '1 BIRT\n2 DATE 44 B.C.', '1 BIRT\n2 DATE 44 BCE'],
  [
    'the other calendars',
    '1 BIRT\n2 DATE BET @#DJULIAN@ 1 JAN 1700 AND @#DFRENCH R@ 1 VEND 2',
    '1 BIRT\n2 DATE BET JULIAN 1 JAN 1700 AND FRENCH_R 1 VEND 2',
  ],
];

describe('speakVersion', () => {
  it.each(pairs)('writes %s the way each version does, from either', (_, older, newer) => {
    expect([older, newer].map((lines) => inVersion('5.5.1', lines))).toEqual([older, older]);
    expect([older, newer].map((lines) => inVersion('7.0', lines))).toEqual([newer, newer]);
  });

  it('leaves alone what only looks alike', () => {
    const lines = '1 EVEN\n2 TYPE married\n2 NOTE (44 B.C.)\n1 NAME A /B/\n2 TYPE _OWN';
    expect(inVersion('7.0', lines)).toBe(lines);
    expect(inVersion('5.5.1', lines)).toBe(lines);
  });
});
