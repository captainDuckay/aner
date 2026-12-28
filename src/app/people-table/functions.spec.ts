import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { createRelationFinder } from '../kinship/functions';
import { buildRows, filterRows, sortRows, splitIntoParts } from './functions';

const tree = buildFamilyTree(
  parseRecords(
    [
      '0 @I1@ INDI\n1 NAME Åse /Holm/\n1 BIRT\n2 DATE 1900\n2 PLAC Køge',
      '0 @I2@ INDI\n1 NAME Bo /Holm/',
      '0 @I3@ INDI\n1 NAME Zenia /Holm/\n1 BIRT\n2 DATE 1850',
    ].join('\n'),
  ),
);
const [start] = tree.people.values();
const rows = buildRows(tree, start, createRelationFinder(tree, start));
const names = (list: typeof rows) => list.map(({ person }) => person.givenName);

describe('people table', () => {
  it('sorts names the way the reader’s language does', () => {
    expect(names(sortRows(rows, { column: 'name', isDescending: false }, ['da']))).toEqual([
      'Bo',
      'Zenia',
      'Åse',
    ]);
  });

  it('keeps people without a date last in both directions', () => {
    expect(names(sortRows(rows, { column: 'born', isDescending: false }))).toEqual([
      'Zenia',
      'Åse',
      'Bo',
    ]);
    expect(names(sortRows(rows, { column: 'born', isDescending: true }))).toEqual([
      'Åse',
      'Zenia',
      'Bo',
    ]);
  });

  it('finds people by birthplace', () => {
    const filter = { text: 'koge', evidence: '', onlyAncestors: false };
    expect(names(filterRows(rows, filter, new Set()))).toEqual(['Åse']);
  });

  it('splits a long list into parts and keeps the rest', () => {
    expect(splitIntoParts([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(splitIntoParts([], 2)).toEqual([]);
  });
});
