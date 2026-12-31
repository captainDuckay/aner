import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords, referencedId, writeGedcom } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { memberTags } from './constants';
import { mergePeople } from './functions';

const merge = (lines: readonly string[], keptId = 'I1', otherId = 'I2') =>
  mergePeople(parseRecords(lines.join('\n')), keptId, otherId);

const treeAfter = (...args: Parameters<typeof merge>) => buildFamilyTree(merge(...args));

const listLinks = (records: GedcomRecords) => {
  const list = (kind: string, from: GedcomRecord, tags: readonly string[]) =>
    from.children
      .filter(({ tag }) => tags.includes(tag))
      .map(({ tag, value }) => ({
        person: kind === 'person' ? from.id : referencedId(value),
        family: kind === 'person' ? referencedId(value) : from.id,
        isChild: ['CHIL', 'FAMC'].includes(tag),
      }));
  const describeAll = (kind: string, recordTag: string, tags: readonly string[]) =>
    records
      .filter(({ tag }) => tag === recordTag)
      .flatMap((record) => list(kind, record, tags))
      .map(({ person, family, isChild }) => `${person} ${family} ${isChild}`)
      .sort();
  return {
    fromPeople: describeAll('person', 'INDI', ['FAMC', 'FAMS']),
    fromFamilies: describeAll('family', 'FAM', memberTags),
  };
};

describe('mergePeople', () => {
  it('leaves a whole tree behind, whoever is merged', () => {
    const records = parseRecords(readFileSync('public/examples/linden-family.ged', 'utf8'));
    const ids = records.flatMap(({ tag, id }) => (tag === 'INDI' && id ? [id] : []));
    const problems = ids.flatMap((keptId, index) =>
      ids.slice(index + 1).flatMap((otherId) => {
        const merged = mergePeople(records, keptId, otherId);
        const { fromPeople, fromFamilies } = listLinks(merged);
        const isWhole =
          fromPeople.join() === fromFamilies.join() &&
          new Set(fromPeople).size === fromPeople.length &&
          !writeGedcom(merged).includes(`@${otherId}@`) &&
          merged.filter(({ tag }) => tag === 'INDI').length === ids.length - 1;
        return isWhole ? [] : [`${keptId} ${otherId}`];
      }),
    );
    expect(problems).toEqual([]);
  });

  it('joins what agrees, and keeps the more exact of two dates and places', () => {
    const text = writeGedcom(
      merge([
        '0 @I1@ INDI\n1 NAME Karen /Lund/\n1 SEX U\n1 BIRT\n2 DATE 1840\n2 PLAC Vejle\n2 SOUR @S1@',
        '0 @I2@ INDI\n1 NAME Karen Marie /Lund/\n1 SEX F\n1 BIRT\n2 DATE 4 MAR 1840\n2 PLAC Vejle, Denmark\n2 SOUR @S2@\n1 DEAT Y',
      ]),
    );
    expect(text).toBe(
      [
        '0 @I1@ INDI',
        '1 NAME Karen Marie /Lund/',
        '1 SEX F',
        '1 BIRT',
        '2 DATE 4 MAR 1840',
        '2 PLAC Vejle, Denmark',
        '2 SOUR @S1@',
        '2 SOUR @S2@',
        '1 DEAT Y',
        '',
      ].join('\n'),
    );
  });

  it('still says that someone died when all it adds is the day it was written down', () => {
    const [, person] = merge([
      '0 HEAD',
      '0 @I1@ INDI',
      '1 DEAT Y',
      '2 _ANERADDED 3 JUN 2026',
      '0 @I2@ INDI',
      '1 DEAT',
    ]);
    expect(person.children.map(({ tag, value }) => `${tag} ${value}`)).toEqual(['DEAT Y']);
  });

  it('keeps both when they disagree, with the chosen person first', () => {
    const person = treeAfter([
      '0 @I1@ INDI\n1 NAME Karen /Lund/\n1 BIRT\n2 DATE 1840\n1 OCCU Weaver',
      '0 @I2@ INDI\n1 NAME Kirsten /Lund/\n1 BIRT\n2 DATE 1843\n1 OCCU Weaver\n1 NOTE Moved away',
    ]).people.get('I1');
    expect(person?.name).toBe('Karen Lund');
    expect(person?.otherNames.map(({ name }) => name)).toEqual(['Kirsten Lund']);
    expect(person?.events.map(({ tag, date }) => [tag, date?.text])).toEqual([
      ['BIRT', '1840'],
      ['BIRT', '1843'],
      ['OCCU', undefined],
    ]);
    expect(person?.notes.map(({ text }) => text)).toEqual(['Moved away']);
  });

  it('makes one family of two with the same parents, and keeps every child once', () => {
    const tree = treeAfter([
      '0 HEAD\n1 _ROOT @I2@',
      '0 @I1@ INDI\n1 NAME Hans /Holm/\n1 FAMS @F1@',
      '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 FAMS @F2@',
      '0 @I3@ INDI\n1 NAME Ane /Friis/\n1 FAMS @F1@\n1 FAMS @F2@',
      '0 @I4@ INDI\n1 NAME Jens /Holm/\n1 FAMC @F1@\n1 FAMC @F2@',
      '0 @I5@ INDI\n1 NAME Sara /Holm/\n1 FAMC @F2@',
      '0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I3@\n1 CHIL @I4@',
      '0 @F2@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I4@\n1 CHIL @I5@\n1 MARR\n2 DATE 1860',
    ]);
    expect([...tree.families.keys()]).toEqual(['F1']);
    expect(tree.families.get('F1')?.childIds).toEqual(['I4', 'I5']);
    expect(tree.families.get('F1')?.events.map(({ tag }) => tag)).toEqual(['MARR']);
    expect(tree.people.get('I5')?.parentFamilyIds).toEqual(['F1']);
    expect(tree.people.get('I4')?.parentFamilyIds).toEqual(['F1']);
  });

  it('fills in the missing parent when both were the same child', () => {
    const tree = treeAfter([
      '0 @I1@ INDI\n1 NAME Jens /Holm/\n1 FAMC @F1@',
      '0 @I2@ INDI\n1 NAME Jens /Holm/\n1 FAMC @F2@',
      '0 @I3@ INDI\n1 NAME Hans /Holm/\n1 FAMS @F1@',
      '0 @I4@ INDI\n1 NAME Ane /Friis/\n1 FAMS @F2@',
      '0 @F1@ FAM\n1 HUSB @I3@\n1 CHIL @I1@',
      '0 @F2@ FAM\n1 WIFE @I4@\n1 CHIL @I2@',
    ]);
    expect([...tree.families.values()]).toEqual([
      expect.objectContaining({ fatherId: 'I3', motherId: 'I4', childIds: ['I1'] }),
    ]);
  });

  it('leaves families alone when they are not the same', () => {
    const tree = treeAfter([
      '0 @I1@ INDI\n1 NAME Jens /Holm/\n1 FAMC @F1@\n1 FAMS @F3@',
      '0 @I2@ INDI\n1 NAME Jens /Holm/\n1 FAMC @F2@\n1 FAMS @F4@',
      '0 @I3@ INDI\n1 NAME Hans /Holm/\n1 FAMS @F1@',
      '0 @I4@ INDI\n1 NAME Peder /Holm/\n1 FAMS @F2@',
      '0 @I5@ INDI\n1 NAME Ane /Friis/\n1 FAMS @F3@',
      '0 @I6@ INDI\n1 NAME Else /Friis/\n1 FAMS @F4@',
      '0 @F1@ FAM\n1 HUSB @I3@\n1 CHIL @I1@',
      '0 @F2@ FAM\n1 HUSB @I4@\n1 CHIL @I2@',
      '0 @F3@ FAM\n1 HUSB @I1@\n1 WIFE @I5@',
      '0 @F4@ FAM\n1 HUSB @I2@\n1 WIFE @I6@',
    ]);
    expect(tree.families.size).toBe(4);
    expect(tree.people.get('I1')?.parentFamilyIds).toEqual(['F1', 'F2']);
    expect(tree.people.get('I1')?.partnerFamilyIds).toEqual(['F3', 'F4']);
  });

  it('points the start person at the one who is left', () => {
    const [head] = merge([
      '0 HEAD\n1 _ROOT @I2@',
      '0 @I1@ INDI\n1 NAME A //',
      '0 @I2@ INDI\n1 NAME A //',
    ]);
    expect(head.children[0].value).toBe('@I1@');
  });
});
