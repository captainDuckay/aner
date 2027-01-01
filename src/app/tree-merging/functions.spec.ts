import { describe, expect, it } from 'vite-plus/test';
import { compareTrees } from '../comparison/functions';
import { buildFamilyTree, parentsOf, partnershipsOf, siblingsOf } from '../family-tree/functions';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { takeDifferences, takePeople } from './functions';

const mine = parseRecords(`0 HEAD
0 @I1@ INDI
1 NAME Anna /Holm/
1 SEX F
1 BIRT
2 DATE 3 MAR 1900
1 FAMC @F1@
0 @I2@ INDI
1 NAME Hans /Holm/
1 SEX M
1 BIRT
2 DATE 1870
1 FAMS @F1@
0 @F1@ FAM
1 HUSB @I2@
1 CHIL @I1@
0 @S1@ SOUR
1 TITL Ribe church book
0 @S2@ SOUR
1 TITL Census 1890
0 TRLR`);

const theirs = parseRecords(`0 HEAD
0 @I1@ INDI
1 NAME Karen /Lund/
1 SEX F
1 BIRT
2 DATE 1872
2 SOUR @S7@
3 PAGE No. 4
1 NOTE @N1@
1 FAMS @F5@
0 @I2@ INDI
1 NAME Anna /Holm/
1 SEX F
1 BIRT
2 DATE 3 MAR 1900
2 PLAC Ribe
2 SOUR @S8@
1 FAMC @F5@
1 FAMS @F6@
0 @I3@ INDI
1 NAME Hans /Holm/
1 SEX M
1 BIRT
2 DATE 12 JUN 1870
1 FAMS @F5@
0 @I4@ INDI
1 NAME Peter /Holm/
1 SEX M
1 FAMC @F5@
0 @I5@ INDI
1 NAME Ole /Krogh/
1 SEX M
1 FAMS @F6@
0 @F5@ FAM
1 HUSB @I3@
1 WIFE @I1@
1 CHIL @I2@
1 CHIL @I4@
0 @F6@ FAM
1 HUSB @I5@
1 WIFE @I2@
1 MARR
2 DATE 1922
0 @N1@ NOTE She could read.
0 @S7@ SOUR
1 TITL ribe church book
0 @S8@ SOUR
1 TITL Family bible
1 REPO @R1@
0 @R1@ REPO
1 NAME At home
0 TRLR`);

const compare = (records: GedcomRecords = mine) =>
  compareTrees(buildFamilyTree(records), buildFamilyTree(theirs), new Set(), new Set());

const takeAllPeople = () => {
  const { pairs, branches } = compare();
  const ids = branches.flatMap(({ people }) => people.map(({ id }) => id));
  return takePeople(mine, theirs, pairs, ids);
};

const personNamed = (records: GedcomRecords, name: string) => {
  const tree = buildFamilyTree(records);
  const person = [...tree.people.values()].find((candidate) => candidate.name === name);
  if (!person) throw new Error(`${name} is not in the tree`);
  return { tree, person };
};

describe('takePeople', () => {
  it('puts new people where they belong in the families that are already here', () => {
    const { tree, person } = personNamed(takeAllPeople(), 'Anna Holm');
    expect(parentsOf(tree, person).father?.name).toBe('Hans Holm');
    expect(parentsOf(tree, person).mother?.name).toBe('Karen Lund');
    expect(siblingsOf(tree, person).map(({ name }) => name)).toEqual(['Peter Holm']);
    const [{ partner, family }] = partnershipsOf(tree, person);
    expect(partner?.name).toBe('Ole Krogh');
    expect(family.events.map(({ label, date }) => [label, date?.text])).toEqual([
      ['Marriage', '1922'],
    ]);
  });

  it('gives them new numbers, and never touches who had the number before', () => {
    const text = writeGedcom(takeAllPeople());
    const ids = [...text.matchAll(/^0 @(\w+)@/gm)].map(([, id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(text).toContain('0 @I1@ INDI\n1 NAME Anna /Holm/');
  });

  it('brings the sources and notes along, and reuses the ones that are here', () => {
    const { person } = personNamed(takeAllPeople(), 'Karen Lund');
    expect(person.notes.map(({ text }) => text)).toEqual(['She could read.']);
    expect(person.birth?.references).toMatchObject([{ title: 'Ribe church book', page: 'No. 4' }]);
    expect(writeGedcom(takeAllPeople()).match(/ribe church book/gi)).toHaveLength(1);
  });

  it('takes one person and leaves the rest', () => {
    const { pairs } = compare();
    const taken = takePeople(mine, theirs, pairs, ['I1']);
    const { tree, person } = personNamed(taken, 'Anna Holm');
    expect(tree.people.size).toBe(3);
    expect(parentsOf(tree, person).mother?.name).toBe('Karen Lund');
    expect(
      compare(taken)
        .branches.flatMap(({ people }) => people)
        .map(({ name }) => name),
    ).toEqual(['Peter Holm', 'Ole Krogh']);
  });

  it('leaves nothing to add once everybody is here', () => {
    const { branches, unconnected } = compare(takeAllPeople());
    expect([branches, unconnected]).toEqual([[], []]);
  });
});

describe('taking over someone whose parents are in doubt', () => {
  it.each(['challenged', 'disproven'])('keeps that they are %s', (status) => {
    const doubting = parseRecords(
      writeGedcom(theirs).replace(
        '1 NAME Peter /Holm/\n1 SEX M\n1 FAMC @F5@',
        `1 NAME Peter /Holm/\n1 SEX M\n1 FAMC @F5@\n2 STAT ${status}\n2 NOTE A guess`,
      ),
    );
    const [one, other] = [mine, doubting].map(buildFamilyTree);
    const { pairs } = compareTrees(one, other, new Set(), new Set());
    const grown = takePeople(mine, doubting, pairs, ['I4']);
    expect(writeGedcom(grown)).toContain(`2 STAT ${status}\n2 NOTE A guess`);
  });
});

describe('takeDifferences', () => {
  it('leaves behind the days something was added to the other tree', () => {
    const dated = parseRecords(
      writeGedcom(theirs).replaceAll(/^2 PLAC .*$/gm, '$&\n3 _ANERADDED 1 MAY 2020'),
    );
    const { pairs, details } = compareTrees(
      buildFamilyTree(mine),
      buildFamilyTree(dated),
      new Set(),
      new Set(),
    );
    const differences = details.flatMap((entry) => entry.differences);
    const written = writeGedcom(takeDifferences(mine, dated, pairs, differences));
    expect(written).toContain('2 PLAC Ribe');
    expect(written).not.toContain('_ANERADDED');
  });

  it('fills in and sharpens what is here, with the sources behind it', () => {
    const { pairs, details } = compare();
    const all = details.flatMap(({ differences }) => differences);
    const taken = takeDifferences(mine, theirs, pairs, all);
    const { tree, person } = personNamed(taken, 'Anna Holm');
    expect(person.birth).toMatchObject({ place: 'Ribe', references: [{ title: 'Family bible' }] });
    expect(parentsOf(tree, person).father?.birth?.date?.text).toBe('12 Jun 1870');
    expect(writeGedcom(taken)).toContain('1 NAME At home');
    expect(compare(taken).details).toEqual([]);
  });
});
