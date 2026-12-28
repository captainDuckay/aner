import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { suggestStartPeople } from './functions';

describe('suggestStartPeople', () => {
  it('suggests the youngest generation with the most ancestors, siblings together', () => {
    const tree = buildFamilyTree(
      parseRecords(
        [
          ...['Lone', 'Anna', 'Bo', 'Mother', 'Grandmother'].map(
            (name, index) => `0 @I${index}@ INDI\n1 NAME ${name}`,
          ),
          '0 @F1@ FAM\n1 WIFE @I3@\n1 CHIL @I1@\n1 CHIL @I2@',
          '0 @F2@ FAM\n1 WIFE @I4@\n1 CHIL @I3@',
        ].join('\n'),
      ),
    );
    expect(
      suggestStartPeople(tree).map(({ person, ancestorCount, generations }) => [
        person.name,
        ancestorCount,
        generations,
      ]),
    ).toEqual([
      ['Anna', 2, 3],
      ['Bo', 2, 3],
      ['Lone', 0, 1],
    ]);
  });
});
