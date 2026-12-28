import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { ancestorsOf } from '../kinship/functions';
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
  findNextSteps(tree, start, dismissed).map(({ kind, title }) => `${kind}: ${title}`);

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

  it('remembers in the file what the user has put aside', () => {
    const [first] = findNextSteps(tree, start, new Set());
    const dismissed = readDismissedSteps(dismissStep(records, first.person.id, nameOfStep(first)));
    expect(listSteps(dismissed)).not.toContain('conflict: Hans Holm died before being born');
    expect(listSteps(dismissed)).toHaveLength(5);
  });
});

describe('measureProgress', () => {
  it('counts known ancestors and shows the next generation to reach', () => {
    expect(measureProgress(ancestorsOf(tree, start))).toEqual([
      { generation: 1, label: 'Parents', known: 1, possible: 2 },
      { generation: 2, label: 'Grandparents', known: 0, possible: 4 },
    ]);
  });
});
