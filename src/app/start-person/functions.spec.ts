import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { findSeparateFamilies, suggestStartPeople } from './functions';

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

describe('findSeparateFamilies', () => {
  const tree = buildFamilyTree(
    parseRecords(
      [
        '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 FAMC @F1@',
        '0 @I2@ INDI\n1 NAME Jens /Holm/\n1 FAMS @F1@',
        '0 @I3@ INDI\n1 NAME Nobody //',
        '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
      ].join('\n'),
    ),
  );

  it('keeps people without a family apart, and puts the start person first', () => {
    const { families, alone } = findSeparateFamilies(tree, 'I2');
    expect(families).toMatchObject([
      { name: 'Holm', peopleCount: 2, choices: [{ descendantCount: 1 }, { ancestorCount: 1 }] },
    ]);
    expect(alone.map(({ name }) => name)).toEqual(['Nobody']);
  });

  it('names a family after the one person with most told, or else the start person', () => {
    const build = (told: string) =>
      buildFamilyTree(
        parseRecords(
          [
            '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 FAMC @F1@',
            `0 @I2@ INDI\n1 NAME Jens /Dahl/\n1 FAMS @F1@${told}`,
            '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
          ].join('\n'),
        ),
      );
    const nameOf = (told: string) => findSeparateFamilies(build(told), 'I1').families[0].name;
    expect(nameOf('')).toBe('Holm');
    expect(nameOf('\n1 RESI\n2 PLAC Ribe')).toBe('Dahl');
  });
});
