import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { numberOf, writeBook } from './functions';

const tree = buildFamilyTree(
  parseRecords(
    [
      '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 SEX F\n1 BIRT\n2 DATE 1845\n2 SOUR @S1@\n3 PAGE 12\n1 FAMC @F1@',
      '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 SEX M\n1 DEAT\n2 DATE 1850\n2 SOUR @S1@\n3 PAGE 12\n1 FAMS @F1@\n1 FAMC @F2@',
      '0 @I3@ INDI\n1 NAME Karen /Bek/\n1 SEX F\n1 DEAT\n2 DATE 1870\n2 SOUR @S1@\n3 PAGE 30\n1 FAMS @F1@',
      '0 @I4@ INDI\n1 NAME Bo /Holm/\n1 SEX M\n1 BIRT\n2 DATE 1841\n1 FAMC @F1@',
      '0 @I5@ INDI\n1 NAME Maren /Lund/\n1 SEX F\n1 FAMS @F2@',
      '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@\n1 CHIL @I4@\n1 MARR\n2 DATE 1840',
      '0 @F2@ FAM\n1 WIFE @I5@\n1 CHIL @I2@',
      '0 @S1@ SOUR\n1 TITL Church book',
    ].join('\n'),
  ),
);

const write = (generations: number) => {
  const start = tree.people.get('I1');
  if (!start) throw new Error('No start person');
  return writeBook(tree, start, generations);
};

describe('numberOf', () => {
  it.each([
    ['', 1],
    ['f', 2],
    ['m', 3],
    ['fm', 5],
    ['mmf', 14],
  ])('gives %s number %i', (path, number) => {
    expect(numberOf(path)).toBe(number);
  });
});

describe('writeBook', () => {
  it('puts the ancestors in chapters by generation', () => {
    const { chapters, peopleCount } = write(5);
    expect(
      chapters.map(({ couples }) =>
        couples.flatMap(({ people }) => people.map(({ number, person }) => [number, person.name])),
      ),
    ).toEqual([
      [[1, 'Anna Holm']],
      [
        [2, 'Hans Holm'],
        [3, 'Karen Bek'],
      ],
      [[5, 'Maren Lund']],
    ]);
    expect(peopleCount).toBe(4);
  });

  it('stops where it is told to', () => {
    expect(write(1).chapters).toHaveLength(2);
  });

  it('lists the children of a couple, and tells of their wedding once', () => {
    const [couple] = write(1).chapters[1].couples;
    expect(couple.children.map(({ name }) => name)).toEqual(['Bo Holm', 'Anna Holm']);
    expect(couple.people.flatMap(({ events }) => events.map(({ event }) => event.tag))).toEqual([
      'MARR',
      'DEAT',
      'DEAT',
    ]);
  });

  it('numbers every source once', () => {
    const { chapters, sources } = write(5);
    expect(sources.map(({ number, title, page }) => [number, title, page])).toEqual([
      [1, 'Church book', '12'],
      [2, 'Church book', '30'],
    ]);
    const [father] = chapters[1].couples[0].people;
    expect(father.events.at(-1)?.sources).toEqual([1]);
  });

  it('says who has not been found', () => {
    expect(write(5).chapters.map(({ missing }) => missing)).toEqual([
      [],
      [],
      ['the father of Hans Holm', 'the parents of Karen Bek'],
    ]);
  });

  it('tells nothing about those who are hidden', () => {
    const start = tree.people.get('I1');
    const book = start && writeBook(tree, start, 1, new Set(['I1']));
    const [anna, hans] = (book?.names ?? []).filter(({ person }) => person.surname === 'Holm');
    expect(anna.story).toBe('');
    expect(hans.story).not.toBe('');
  });

  it('lists the names by surname', () => {
    expect(write(5).names.map(({ person }) => person.name)).toEqual([
      'Karen Bek',
      'Anna Holm',
      'Hans Holm',
      'Maren Lund',
    ]);
  });
});
