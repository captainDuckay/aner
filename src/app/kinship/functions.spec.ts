import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { parseRecords } from '../gedcom/functions';
import { createRelationFinder, describeAncestor, lineOfDescent } from './functions';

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

describe('lineOfDescent', () => {
  it('walks from the start person to the ancestor', () => {
    expect(
      lineOfDescent(tree, personNamed('me'), personNamed('greatGrandmother')).map(({ id }) => id),
    ).toEqual(['me', 'father', 'grandmother', 'greatGrandmother']);
  });
});
