import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { dismissStep } from '../tree-editing/functions';
import { findNextSteps, measureProgress, nameOfStep, readDismissedSteps } from './functions';

const records = parseRecords(
  [
    '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 BIRT\n2 DATE 1900\n2 SOUR Church book\n1 FAMC @F1@',
    '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 BIRT\n2 DATE 1892\n1 DEAT\n2 DATE 1880\n1 FAMS @F1@',
    '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
  ].join('\n'),
);
const tree = buildFamilyTree(records);
const start = [...tree.people.values()][0];

const listSteps = (dismissed: ReadonlySet<string> = new Set()) =>
  findNextSteps(tree, start, dismissed, new Set()).map(({ kind, title }) => `${kind}: ${title}`);

describe('findNextSteps', () => {
  it('finds what is wrong, missing and unsourced along the line', () => {
    expect(listSteps()).toEqual([
      'conflict: Hans Holm died before being born',
      'conflict: Hans Holm was 8 when Anna Holm was born',
      'parents: Who was the mother of Anna Holm?',
      'dates: When did Anna Holm die?',
      'parents: Who were the parents of Hans Holm?',
      'source: Where do the facts about Hans Holm come from?',
    ]);
  });

  it('looks for a grave when somebody outlived the open censuses', () => {
    const dead = (born: number) => {
      const family = buildFamilyTree(
        parseRecords(`0 @I1@ INDI\n1 NAME Karen /Holm/\n1 BIRT\n2 DATE ${born}\n1 DEAT Y`),
      );
      const [person] = family.people.values();
      const steps = findNextSteps(family, person, new Set(), new Set());
      return steps.find(({ kind }) => kind === 'dates')?.reason;
    };
    expect(dead(1840)).toContain('censuses');
    expect(dead(1912)).toContain('gravestone');
  });

  it('sends nobody to closed archives for what the family knows', () => {
    const reasons = findNextSteps(tree, start, new Set(), new Set(['I1'])).map(
      ({ title, reason }) => `${title} ${reason}`,
    );
    expect(reasons).toContainEqual(
      expect.stringMatching(/^Who was the mother of Anna Holm\? .* Someone in the family can/),
    );
    expect(reasons).toContainEqual(
      expect.stringMatching(/^Who were the parents of Hans.* baptism/),
    );
  });

  it('does not ask when somebody died who may be alive', () => {
    const titles = findNextSteps(tree, start, new Set(), new Set(['I1'])).map(({ title }) => title);
    expect(titles).not.toContain('When did Anna Holm die?');
  });

  it('knows what a name says about the father, and who stood by at the baptism', () => {
    const karen = buildFamilyTree(
      parseRecords(
        '0 @I1@ INDI\n1 NAME Karen /Jensdatter/\n1 BIRT\n2 DATE 1791\n1 ASSO @I2@\n2 RELA Godfather\n0 @I2@ INDI\n1 NAME Niels /Bertelsen/',
      ),
    );
    const [step] = findNextSteps(karen, [...karen.people.values()][0], new Set(), new Set());
    expect(step).toMatchObject({
      missingParent: 'father',
      reason:
        'The name Jensdatter says that the father was called Jens. ' +
        'Look for the baptism around 1791. It usually names both parents. ' +
        'Godparents were often relatives, so look at Niels Bertelsen too.',
    });
  });

  it('remembers in the file what the user has put aside', () => {
    const [first] = findNextSteps(tree, start, new Set(), new Set());
    const dismissed = readDismissedSteps(dismissStep(records, first.person.id, nameOfStep(first)));
    expect(listSteps(dismissed)).not.toContain('conflict: Hans Holm died before being born');
    expect(listSteps(dismissed)).toHaveLength(5);
  });
});

describe('measureProgress', () => {
  it('counts known ancestors and shows the next generation to reach', () => {
    expect(measureProgress(tree, start)).toEqual([
      { generation: 1, label: 'Parents', known: 1, people: 1, possible: 2 },
      { generation: 2, label: 'Grandparents', known: 0, people: 0, possible: 4 },
    ]);
  });
});
