import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { parseRecords } from '../gedcom/functions';
import {
  createRelationFinder,
  describeAncestor,
  findRelationPath,
  findSharedDescendant,
  tellStepsNotByBirth,
  tellUncertainSteps,
} from './functions';

const people: Readonly<Record<string, string>> = {
  me: 'M',
  father: 'M',
  mother: 'F',
  grandfather: 'M',
  grandmother: 'F',
  greatGrandmother: 'F',
  aunt: 'F',
  uncleByMarriage: 'M',
  cousin: 'F',
  cousinsSon: 'M',
};

const families: readonly (readonly [string, string, readonly string[]])[] = [
  ['father', 'mother', ['me']],
  ['grandfather', 'grandmother', ['father', 'aunt']],
  ['', 'greatGrandmother', ['grandmother']],
  ['uncleByMarriage', 'aunt', ['cousin']],
  ['', 'cousin', ['cousinsSon']],
];

const tree = buildFamilyTree(
  parseRecords(
    [
      ...Object.entries(people).map(([id, sex]) => {
        const links = families.flatMap(([father, mother, children], index) => [
          ...([father, mother].includes(id) ? [`1 FAMS @F${index}@`] : []),
          ...(children.includes(id) ? [`1 FAMC @F${index}@`] : []),
        ]);
        return [`0 @${id}@ INDI`, `1 NAME ${id} //`, `1 SEX ${sex}`, ...links].join('\n');
      }),
      ...families.map(([father, mother, children], index) =>
        [
          `0 @F${index}@ FAM`,
          ...(father ? [`1 HUSB @${father}@`] : []),
          `1 WIFE @${mother}@`,
          ...children.map((child) => `1 CHIL @${child}@`),
        ].join('\n'),
      ),
    ].join('\n'),
  ),
);

const personNamed = (id: string): Person => {
  const person = tree.people.get(id);
  if (!person) throw new Error(`No person ${id}`);
  return person;
};

describe('createRelationFinder', () => {
  it.each([
    ['me', 'me', 'Start person'],
    ['me', 'mother', 'Mother'],
    ['me', 'grandmother', 'Father’s mother'],
    ['me', 'greatGrandmother', 'Great-grandmother'],
    ['me', 'aunt', 'Aunt'],
    ['me', 'cousin', '1st cousin'],
    ['me', 'cousinsSon', '1st cousin once removed'],
    ['me', 'uncleByMarriage', 'Partner of aunt'],
    ['grandmother', 'cousinsSon', 'Great-grandson'],
    ['aunt', 'me', 'Nephew'],
  ])('describes, seen from %s, %s as %s', (start, target, expected) => {
    expect(createRelationFinder(tree, personNamed(start))(personNamed(target))).toBe(expected);
  });
});

describe('describeAncestor', () => {
  it('counts the greats', () => {
    expect(describeAncestor('male', 'ffmfm')).toBe('3× great-grandfather');
  });
});

describe('findRelationPath', () => {
  const find = (start: string, person: string) => {
    const path = findRelationPath(tree, personNamed(start), personNamed(person));
    const names = (steps: readonly Person[] = []) => steps.map(({ id }) => id).join(' ');
    return (
      path && [
        names([...path.toStart, ...(path.startPartner ? [path.startPartner] : [])]),
        names(path.shared),
        names(path.toPerson),
        path.partner?.id,
      ]
    );
  };

  it.each([
    ['me', 'greatGrandmother', ['grandmother father me', 'greatGrandmother', '', undefined]],
    ['grandmother', 'me', ['', 'grandmother', 'father me', undefined]],
    ['me', 'aunt', ['father me', 'grandfather grandmother', 'aunt', undefined]],
    [
      'me',
      'cousinsSon',
      ['father me', 'grandfather grandmother', 'aunt cousin cousinsSon', undefined],
    ],
    ['me', 'uncleByMarriage', ['father me', 'grandfather grandmother', 'aunt', 'uncleByMarriage']],
    ['father', 'mother', undefined],
    ['mother', 'aunt', ['father mother', 'grandfather grandmother', 'aunt', undefined]],
    [
      'uncleByMarriage',
      'greatGrandmother',
      ['grandmother aunt uncleByMarriage', 'greatGrandmother', '', undefined],
    ],
    ['me', 'me', undefined],
  ])('leads from %s to %s', (start, person, expected) => {
    expect(find(start, person)).toEqual(expected);
  });
});

describe('a way that is not by birth all along', () => {
  const adopted = buildFamilyTree(
    parseRecords(
      [
        '0 @I1@ INDI\n1 NAME Anna //\n1 FAMC @F1@\n2 PEDI adopted',
        '0 @I2@ INDI\n1 NAME Hans //\n1 SEX M\n1 FAMC @F2@',
        '0 @I3@ INDI\n1 NAME Jens //\n1 SEX M',
        '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
        '0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I2@',
      ].join('\n'),
    ),
  );
  const [anna, hans, jens] = adopted.people.values();

  it('says which step it is', () => {
    const path = findRelationPath(adopted, anna, jens);
    expect(path && tellStepsNotByBirth(adopted, path)).toEqual(['Anna was adopted by Hans.']);
    expect(createRelationFinder(adopted, anna)(hans)).toBe('Adoptive father');
  });
});

describe('a way that is uncertain', () => {
  const doubted = buildFamilyTree(
    parseRecords(
      [
        '0 @I1@ INDI\n1 NAME Anna //\n1 FAMC @F1@',
        '0 @I2@ INDI\n1 NAME Hans //\n1 SEX M\n1 DEAT Y\n1 FAMC @F2@\n2 STAT challenged',
        '0 @I3@ INDI\n1 NAME Jens //\n1 SEX M',
        '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
        '0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I2@',
      ].join('\n'),
    ),
  );
  const [anna, , jens] = doubted.people.values();

  it('says which step it is', () => {
    const path = findRelationPath(doubted, anna, jens);
    expect(path && tellUncertainSteps(path)).toEqual([
      'It is uncertain whether Hans was a child of Jens.',
    ]);
  });

  it('makes no relatives of a family that is only possible', () => {
    const possible = buildFamilyTree(
      parseRecords(
        [
          '0 @I1@ INDI\n1 NAME Anna //\n1 FAMC @F1@\n1 FAMC @F2@\n2 STAT challenged',
          '0 @I2@ INDI\n1 NAME Hans //\n1 FAMS @F1@',
          '0 @I3@ INDI\n1 NAME Jens //\n1 FAMS @F2@',
          '0 @I4@ INDI\n1 NAME Bo //\n1 FAMC @F2@',
          '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
          '0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I1@\n1 CHIL @I4@',
        ].join('\n'),
      ),
    );
    const [child, , , bo] = possible.people.values();
    expect(createRelationFinder(possible, bo)(child)).toBe('');
  });
});

describe('a parent who married again', () => {
  const blended = buildFamilyTree(
    parseRecords(
      [
        '0 @I1@ INDI\n1 NAME Anna //\n1 FAMC @F1@',
        '0 @I2@ INDI\n1 NAME Hans //\n1 SEX M\n1 FAMC @F2@',
        '0 @I3@ INDI\n1 NAME Lise //\n1 SEX F\n1 FAMC @F3@',
        '0 @I4@ INDI\n1 NAME Karen //\n1 SEX F\n1 FAMS @F1@\n1 FAMS @F2@',
        '0 @I5@ INDI\n1 NAME Jens //\n1 SEX M\n1 FAMS @F1@',
        '0 @I6@ INDI\n1 NAME Ole //\n1 SEX M\n1 FAMS @F2@\n1 FAMS @F3@',
        '0 @F1@ FAM\n1 HUSB @I5@\n1 WIFE @I4@\n1 CHIL @I1@',
        '0 @F2@ FAM\n1 HUSB @I6@\n1 WIFE @I4@\n1 CHIL @I2@',
        '0 @F3@ FAM\n1 HUSB @I6@\n1 CHIL @I3@',
      ].join('\n'),
    ),
  );
  const [anna, hans, lise] = blended.people.values();

  it('tells half-siblings from the children of a new partner', () => {
    const relationOf = createRelationFinder(blended, anna);
    expect(relationOf(hans)).toBe('Half-brother');
    expect(createRelationFinder(blended, hans)(lise)).toBe('Half-sister');
  });
});

describe('findSharedDescendant', () => {
  it.each([
    ['grandfather', 'uncleByMarriage', 'cousin'],
    ['father', 'mother', 'me'],
    ['me', 'aunt', undefined],
  ])('finds who %s and %s have in common', (first, second, shared) => {
    expect(findSharedDescendant(tree, personNamed(first), personNamed(second))?.id).toBe(shared);
  });
});
