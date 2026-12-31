import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree, describeOtherName } from '../family-tree/functions';
import { LifeEvent, Person } from '../family-tree/models';
import { parseRecords, usesVersion7, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { upgradeToVersion7 } from './functions';
import { upgradeAge, upgradeDate, upgradeDegrees, upgradePath } from './values';

const head = '0 HEAD\n1 SOUR MyProgram\n1 GEDC\n2 VERS 5.5.1\n2 FORM LINEAGE-LINKED\n1 CHAR UTF-8';
const upgraded = (...lines: readonly string[]): string =>
  writeGedcom(upgradeToVersion7(parseRecords([head, ...lines, '0 TRLR'].join('\n'))));

const tellEvent = ({ label, detail, date, place, age, notes, references }: LifeEvent) => [
  label,
  detail,
  date?.text,
  place,
  age,
  notes.map(({ text }) => text),
  references.map(({ title, page, text }) => [title, page, text]),
];
const tellPerson = (person: Person) => ({
  name: person.name,
  otherNames: person.otherNames.map(describeOtherName),
  sex: person.sex,
  events: person.events.map(tellEvent),
  notes: person.notes.map(({ text }) => text),
  parents: person.parentFamilyIds,
  parentKinds: [...person.parentKinds],
  partners: person.partnerFamilyIds,
  ties: person.associates.map(({ personId, role, text }) => [personId, role ?? text]),
  references: person.references.map(({ title, page }) => [title, page]),
  media: person.media.map(({ file, title, isPreferred }) => [file, title, isPreferred]),
});
const tellTree = (records: GedcomRecords) =>
  [...buildFamilyTree(records).people.values()].map(tellPerson);

describe('a copy as GEDCOM 7', () => {
  it.each(['linden-family', 'skywalker-family'])('tells the same as before: %s', (name) => {
    const records = parseRecords(readFileSync(`public/examples/${name}.ged`, 'utf8'));
    const copy = parseRecords(writeGedcom(upgradeToVersion7(records)));
    expect(usesVersion7(copy)).toBe(true);
    expect(tellTree(copy)).toEqual(tellTree(records));
    expect(upgradeToVersion7(copy)).toBe(copy);
  });

  it('says which version it is, and leaves out what only older files have', () => {
    expect(upgraded()).toBe('0 HEAD\n1 GEDC\n2 VERS 7.0\n1 SOUR MyProgram\n0 TRLR\n');
  });

  it('gives photos and written sources a record of their own', () => {
    const text = upgraded(
      '0 @i-1@ INDI\n1 NAME A //\n1 OBJE\n2 FILE C:\\My photos\\a.jpg\n3 FORM jpg\n4 MEDI photo\n2 TITL A\n2 _PRIM Y',
      '1 BIRT\n2 SOUR Church book\n3 PAGE 4\n1 DEAT\n2 SOUR Church book',
    );
    expect(text).toContain(
      [
        '0 @I_1@ INDI\n1 NAME A //\n1 OBJE @O1@\n2 _PRIM Y',
        '1 BIRT\n2 SOUR @S1@\n3 PAGE 4\n1 DEAT\n2 SOUR @S1@',
        '0 @O1@ OBJE\n1 FILE file:///C:/My%20photos/a.jpg\n2 FORM image/jpeg\n3 MEDI PHOTO\n2 TITL A',
        '0 @S1@ SOUR\n1 TITL Church book\n0 TRLR',
      ].join('\n'),
    );
  });

  it('points to shared notes, and to nobody when the record is missing', () => {
    expect(
      upgraded(
        '0 @I1@ INDI\n1 NOTE @N1@\n1 NOTE Own\n1 FAMC @F9@\n1 _ROOT @N1@',
        '0 @N1@ NOTE Shared',
      ),
    ).toContain(
      '1 SNOTE @N1@\n1 NOTE Own\n1 FAMC @VOID@\n1 _ROOT @N1@\n0 @N1@ SNOTE Shared\n0 TRLR',
    );
  });

  it('keeps what version 7 has no room for as an extension', () => {
    const text = upgraded('0 @I1@ INDI\n1 RESN none\n1 COLOUR green\n1 BIRT at sea\n1 EVEN');
    expect(text).toContain('1 _RESN none\n1 _COLOUR green\n1 BIRT\n2 NOTE at sea\n1 EVEN\n2 TYPE ');
  });

  it('moves numbers, other names and contact details to where they belong now', () => {
    const text = upgraded(
      '0 @I1@ INDI\n1 ALIA Bo\n1 NAME A /B/\n2 GIVN A\n2 SURN B, C d\n1 SEX Female\n1 RIN MH:I1\n1 EMAIL a@b.dk',
    );
    expect(text).toContain(
      [
        '1 NAME A /B/\n2 GIVN A\n2 SURN B\n2 SURN C d\n1 NAME Bo\n2 TYPE AKA\n1 SEX F',
        '1 EXID MH:I1\n2 TYPE https://gedcom.io/terms/v7/RIN#MyProgram\n1 RESI\n2 EMAIL a@b.dk',
      ].join('\n'),
    );
    expect([...buildFamilyTree(parseRecords(text)).people.values()][0].externalId).toBe('MH:I1');
  });
});

describe('values in a copy as GEDCOM 7', () => {
  it.each([
    ['ABT 1845', 'ABT 1845', undefined],
    ['Abt. 1845', 'ABT 1845', 'Abt. 1845'],
    ['30 JAN 1648/9', '30 JAN 1649', '30 JAN 1648/9'],
    ['BET 1900 AND 1880', 'BET 1880 AND 1900', undefined],
    ['INT 1850 (at harvest)', '1850', 'at harvest'],
    ['@#DROMAN@ 71', '_ROMAN 71', undefined],
    ['FROM 25 SVN 5757 TO 26 IYR 5757', 'FROM HEBREW 25 SVN 5757 TO HEBREW 26 IYR 5757', undefined],
    ['@#DFRENCH R@ 11 NIVO 6', 'FRENCH_R 11 NIVO 6', undefined],
    ['(41 BBY)', '', '41 BBY'],
    ['some day', '', 'some day'],
  ])('dates: %s', (written, value, phrase) => {
    const date = { tag: 'DATE', id: undefined, value: written, children: [] };
    expect(upgradeDate(date)).toEqual({ value, phrase });
  });

  it.each([
    ['45', '45y'],
    ['> 25Y 3m', '> 25y 3m'],
    ['CHILD', '< 8y'],
    ['old', ''],
  ])('ages: %s', (written, value) => {
    expect(upgradeAge(written).value).toBe(value);
  });

  it.each([
    ['photos/æble 1.jpg', 'photos/%C3%A6ble%201.jpg'],
    ['photos/a%20b.jpg', 'photos/a%20b.jpg'],
    ['100% #1.jpg', '100%25%20%231.jpg'],
    ['/home/a.jpg', 'file:///home/a.jpg'],
    ['\\\\nas\\a.jpg', 'file://nas/a.jpg'],
    ['https://a.dk/b c?d=1#e', 'https://a.dk/b%20c?d=1#e'],
  ])('files: %s', (written, value) => {
    expect(upgradePath(written)).toBe(value);
    expect(upgradePath(value)).toBe(value);
  });

  it('positions, also in minutes and seconds', () => {
    expect(
      ['55.5', '-3', 'n18.15', `+50° 3' 1.5"`, 'x'].map((at) => upgradeDegrees(at, 'NS')),
    ).toEqual(['N55.5', 'S3', 'N18.15', 'N50.050417', undefined]);
  });
});
