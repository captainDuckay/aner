import { describe, expect, it } from 'vite-plus/test';
import { parseDate } from '../dates/functions';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { compareDates, compareTrees, compareWords } from './functions';

const mine = parseRecords(`0 HEAD
0 @I1@ INDI
1 NAME Anna /Holm/
1 SEX F
1 BIRT
2 DATE 3 MAR 1900
2 PLAC Ribe
1 FAMC @F1@
0 @I2@ INDI
1 NAME Hans /Holm/
1 SEX M
1 BIRT
2 DATE 1870
1 DEAT
2 DATE 1940
1 FAMS @F1@
0 @I3@ INDI
1 NAME Karen /Lund/
1 SEX F
1 BIRT
2 DATE ABT 1872
2 PLAC Varde
1 FAMS @F1@
0 @I4@ INDI
1 NAME Only /Mine/
1 FAMS @F2@
0 @F1@ FAM
1 HUSB @I2@
1 WIFE @I3@
1 CHIL @I1@
0 @F2@ FAM
1 HUSB @I4@
0 TRLR`);

const theirs = parseRecords(`0 HEAD
0 @P7@ INDI
1 NAME Anna Marie /Holm/
1 SEX F
1 BIRT
2 DATE 3 MAR 1900
2 PLAC Ribe, Denmark
2 SOUR @S1@
3 PAGE No. 4
1 FAMC @F9@
0 @P1@ INDI
1 NAME Hans /Holm/
1 SEX M
1 BIRT
2 DATE 12 JUN 1870
2 PLAC Esbjerg
1 DEAT
2 DATE 1941
1 OCCU Smith
1 FAMS @F9@
1 FAMC @F8@
0 @P2@ INDI
1 NAME Karen /Holm/
1 SEX F
1 BIRT
2 DATE 1872
2 PLAC Kolding
1 FAMS @F9@
0 @P3@ INDI
1 NAME Jens /Holm/
1 SEX M
1 BIRT
2 DATE 1840
1 FAMS @F8@
0 @P4@ INDI
1 NAME Peter /Holm/
1 SEX M
1 FAMC @F8@
0 @P5@ INDI
1 NAME Niels /Stranger/
1 FAMS @F7@
0 @F9@ FAM
1 HUSB @P1@
1 WIFE @P2@
1 CHIL @P7@
1 MARR
2 DATE 5 MAY 1898
0 @F8@ FAM
1 HUSB @P3@
1 CHIL @P1@
1 CHIL @P4@
0 @F7@ FAM
1 HUSB @P5@
0 @S1@ SOUR
1 TITL Ribe church book
0 TRLR`);

const familyWithFather = (name: string, mother: string) =>
  parseRecords(`0 @I1@ INDI
1 NAME Anna /Holm/
1 SEX F
1 BIRT
2 DATE 3 MAR 1900
1 FAMC @F1@
0 @I2@ INDI
1 NAME ${name}
1 SEX M
1 FAMS @F1@
0 @I3@ INDI
1 NAME Karen /Lund/
1 SEX F
1 FAMS @F1@
0 @F1@ FAM
1 HUSB @I2@
${mother}
1 CHIL @I1@`);

const compare = (lineIds: readonly string[] = ['I1', 'I2', 'I3']) =>
  compareTrees(buildFamilyTree(mine), buildFamilyTree(theirs), new Set(lineIds), new Set());

describe('compareTrees', () => {
  it('recognises the same people under other numbers, and a wife by her married name', () => {
    expect(Object.fromEntries(compare().pairs.people)).toEqual({ P7: 'I1', P1: 'I2', P2: 'I3' });
  });

  it('tells what the other file adds, says more exactly, or says differently', () => {
    const listed = compare().details.flatMap(({ person, differences }) =>
      differences.map(
        ({ kind, label, mine: here, theirs: there }) =>
          `${person.name}: ${kind} ${label}: ${here} > ${there}`,
      ),
    );
    expect(listed.sort()).toEqual([
      'Anna Holm: missing Source on the birth:  > Ribe church book, No. 4',
      'Anna Holm: moreExact Name: Anna Holm > Anna Marie Holm',
      'Anna Holm: moreExact Place of birth: Ribe > Ribe, Denmark',
      'Hans Holm: disagrees Death: 1940 > 1941',
      'Hans Holm: missing Marriage:  > 5 May 1898',
      'Hans Holm: missing Occupation:  > Smith',
      'Hans Holm: missing Place of birth:  > Esbjerg',
      'Hans Holm: moreExact Birth: 1870 > 12 Jun 1870',
      'Karen Lund: disagrees Name: Karen Lund > Karen Holm',
      'Karen Lund: disagrees Place of birth: Varde > Kolding',
      'Karen Lund: moreExact Birth: about 1872 > 1872',
    ]);
  });

  it('gathers new people into branches, from the one closest to someone known', () => {
    const [branch, ...others] = compare().branches;
    expect(others).toEqual([]);
    expect(branch.people.map(({ name }) => name)).toEqual(['Jens Holm', 'Peter Holm']);
    expect(branch.isInLine).toBe(true);
    expect(
      branch.links.map(({ person, relation, relative }) => [person.name, relation, relative.name]),
    ).toEqual([
      ['Jens Holm', 'Father', 'Hans Holm'],
      ['Peter Holm', 'Brother', 'Hans Holm'],
    ]);
  });

  it('follows a corrected first name in a newer copy of the same file', () => {
    const newer = parseRecords(writeGedcom(mine).replace('Hans /Holm/', 'Mads /Holm/'));
    const { pairs, details } = compareTrees(
      buildFamilyTree(mine),
      buildFamilyTree(newer),
      new Set(),
      new Set(),
    );
    expect(pairs.people.get('I2')).toBe('I2');
    expect(details.flatMap(({ differences }) => differences)).toMatchObject([
      { kind: 'disagrees', label: 'Name', mine: 'Hans Holm', theirs: 'Mads Holm' },
    ]);
  });

  it('lists who is only in one of them', () => {
    expect(compare().onlyHere.map(({ name }) => name)).toEqual(['Only Mine']);
    expect(compare().unconnected.map(({ name }) => name)).toEqual(['Niels Stranger']);
  });

  it('does not take a namesake for the same person', () => {
    const namesake = parseRecords(
      '0 @X1@ INDI\n1 NAME Hans /Holm/\n1 SEX M\n1 BIRT\n2 DATE 1870\n2 PLAC Aalborg',
    );
    const { pairs } = compareTrees(
      buildFamilyTree(mine),
      buildFamilyTree(namesake),
      new Set(),
      new Set(),
    );
    expect(pairs.people.size).toBe(0);
  });

  it.each([
    ['with the same mother', '1 WIFE @I3@'],
    ['when no mother is known', '1 NOTE No mother'],
  ])('shows another father as a disagreement, and never as a new person, %s', (_, mother) => {
    const { branches, details } = compareTrees(
      buildFamilyTree(familyWithFather('Hans /Holm/', mother)),
      buildFamilyTree(familyWithFather('Søren /Krogh/', mother)),
      new Set(),
      new Set(),
    );
    expect(branches).toEqual([]);
    expect(details.flatMap(({ differences }) => differences)).toMatchObject([
      { kind: 'disagrees', label: 'Father', mine: 'Hans Holm', theirs: 'Søren Krogh' },
    ]);
  });
});

describe('compareDates', () => {
  const event = (value: string) => parseDate(value);

  it.each([
    ['1850', '3 MAR 1850', 'moreExact'],
    ['3 MAR 1850', '1850', 'same'],
    ['MAR 1850', '3 APR 1850', 'disagrees'],
    ['ABT 1850', '1853', 'moreExact'],
    ['ABT 1850', '1860', 'disagrees'],
    ['BEF 1850', '1849', 'moreExact'],
    ['BEF 1850', '1851', 'disagrees'],
    ['BET 1840 AND 1850', '4 MAY 1845', 'moreExact'],
    ['', '1850', 'missing'],
    ['1850', '', 'same'],
  ])('finds that for %s, %s is %s', (here, there, agreement) => {
    expect(compareDates(event(here), event(there))).toBe(agreement);
  });
});

describe('compareWords', () => {
  it.each([
    ['Ribe', 'Ribe, Danmark', 'moreExact'],
    ['Ribe, Denmark', 'Ribe', 'same'],
    ['Ribe, Denmark', 'RIBE, Danmark', 'same'],
    ['Aabenraa', 'Åbenrå', 'same'],
    ['', 'Ribe', 'missing'],
    ['Ribe', 'Varde', 'disagrees'],
  ])('finds that for %s, %s is %s', (here, there, agreement) => {
    expect(compareWords(here, there)).toBe(agreement);
  });
});
