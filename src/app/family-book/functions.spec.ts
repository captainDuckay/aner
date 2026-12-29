import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { numberOf, writeAncestorsBook, writeDescendantsBook } from './functions';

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
  return writeAncestorsBook(tree, start, generations);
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

describe('writeAncestorsBook', () => {
  it('puts the ancestors in chapters by generation', () => {
    const { chapters, peopleCount } = write(5);
    expect(
      chapters.map(({ families }) =>
        families.flatMap(({ people }) => people.map(({ number, person }) => [number, person.name])),
      ),
    ).toEqual([
      [['1', 'Anna Holm']],
      [
        ['2', 'Hans Holm'],
        ['3', 'Karen Bek'],
      ],
      [['5', 'Maren Lund']],
    ]);
    expect(peopleCount).toBe(4);
  });

  it('stops where it is told to', () => {
    expect(write(1).chapters).toHaveLength(2);
  });

  it('lists the children of a couple, and tells of their wedding once', () => {
    const [couple] = write(1).chapters[1].families;
    expect(couple.children.map(({ person }) => person.name)).toEqual(['Bo Holm', 'Anna Holm']);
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
    const [father] = chapters[1].families[0].people;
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
    const book = start && writeAncestorsBook(tree, start, 1, new Set(['I1']));
    const [[anna], [hans]] = (book?.chapters ?? []).map(({ families }) => families[0].people);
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

describe('writeDescendantsBook', () => {
  const cousins = buildFamilyTree(
    parseRecords(
      [
        '0 @I1@ INDI\n1 NAME Hans /Holm/\n1 SEX M\n1 FAMS @F1@\n1 FAMS @F2@',
        '0 @I2@ INDI\n1 NAME Karen /Bek/\n1 SEX F\n1 FAMS @F1@',
        '0 @I3@ INDI\n1 NAME Maren /Lund/\n1 SEX F\n1 FAMS @F2@',
        '0 @I4@ INDI\n1 NAME Anna /Holm/\n1 SEX F\n1 FAMC @F1@\n1 FAMS @F3@',
        '0 @I5@ INDI\n1 NAME Bo /Holm/\n1 SEX M\n1 FAMC @F2@\n1 FAMS @F4@',
        '0 @I6@ INDI\n1 NAME Carl /Holm/\n1 SEX M\n1 FAMC @F3@\n1 FAMS @F5@',
        '0 @I7@ INDI\n1 NAME Ditte /Holm/\n1 SEX F\n1 FAMC @F4@\n1 FAMS @F5@',
        '0 @I8@ INDI\n1 NAME Eva /Holm/\n1 SEX F\n1 FAMC @F5@',
        '0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I2@\n1 CHIL @I4@',
        '0 @F2@ FAM\n1 HUSB @I1@\n1 WIFE @I3@\n1 CHIL @I5@',
        '0 @F3@ FAM\n1 WIFE @I4@\n1 CHIL @I6@',
        '0 @F4@ FAM\n1 HUSB @I5@\n1 CHIL @I7@',
        '0 @F5@ FAM\n1 HUSB @I6@\n1 WIFE @I7@\n1 CHIL @I8@',
      ].join('\n'),
    ),
  );
  const writeFrom = (id: string, generations = 9) => {
    const start = cousins.people.get(id);
    if (!start) throw new Error(`No person ${id}`);
    return writeDescendantsBook(cousins, start, generations);
  };

  it('numbers the children after their parent, and puts partners beside them', () => {
    expect(
      writeFrom('I1').chapters.map(({ families }) =>
        families.map(({ people }) =>
          people.map(({ number, person }) => `${number} ${person.givenName}`.trim()).join(' & '),
        ),
      ),
    ).toEqual([
      ['1 Hans & Karen & Maren'],
      ['1.1 Anna', '1.2 Bo'],
      ['1.1.1 Carl', '1.2.1 Ditte'],
      ['1.1.1.1 Eva'],
    ]);
  });

  it('gives the child of two cousins one number, wherever it is listed', () => {
    const [carl, ditte] = writeFrom('I1').chapters[2].families;
    expect([...carl.children, ...ditte.children].map(({ number }) => number)).toEqual([
      '1.1.1.1',
      '1.1.1.1',
    ]);
  });

  it('counts everyone once, and stops where it is told to', () => {
    expect(writeFrom('I1').peopleCount).toBe(8);
    expect(writeFrom('I1', 1).peopleCount).toBe(5);
    expect(writeFrom('I8').chapters).toHaveLength(1);
  });

  it('says what each of them is to the first', () => {
    const { chapters } = writeFrom('I1');
    expect(chapters.map(({ families }) => families[0].people[0].relation)).toEqual([
      '',
      'Daughter',
      'Grandson',
      'Great-granddaughter',
    ]);
  });
});
