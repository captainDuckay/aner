import { describe, expect, it } from 'vite-plus/test';
import { parseRecords } from '../gedcom/functions';
import { buildFamilyTree, siblingsOf } from './functions';

const readPerson = (lines: string) => {
  const tree = buildFamilyTree(parseRecords(`0 @I1@ INDI\n1 NAME Jens /Holm/\n${lines}`));
  return [...tree.people.values()][0];
};

describe('buildFamilyTree', () => {
  it('falls back to baptism and burial when birth and death have no date', () => {
    const person = readPerson('1 BIRT\n1 CHR\n2 DATE 1790\n1 DEAT Y\n1 BURI\n2 DATE 1850');
    expect(person.lifespan).toBe('bap. 1790 – bur. 1850');
  });

  it('does not present someone born centuries ago as living', () => {
    expect(readPerson('1 BIRT\n2 DATE 1790').lifespan).toBe('1790 – ?');
  });

  it('shows a person without a death as living', () => {
    expect(readPerson(`1 BIRT\n2 DATE ${new Date().getFullYear() - 30}`).isDeceased).toBe(false);
  });

  it('lists events in the order they happened', () => {
    const person = readPerson('1 DEAT Y\n1 CENS\n2 DATE 1834\n1 OCCU Smed\n1 BIRT\n2 DATE 1820');
    expect(person.events.map(({ label }) => label)).toEqual([
      'Birth',
      'Census',
      'Occupation',
      'Death',
    ]);
  });

  it.each([
    ['1 BIRT\n2 SOUR Kirkebog\n3 PAGE 4', 'cited'],
    ['1 BIRT\n2 NOTE Kilde: Folketælling 1901', 'noted'],
    ['1 NOTE <p>Kildebevis:</p><p>Fødte 1822</p>', 'noted'],
    ['1 BIRT\n2 NOTE KB 1941-1960 Holmby', 'noted'],
    ['1 NOTE Død 12. december 1842', 'none'],
    ['1 SOUR x\n2 EVEN Smart Matching', 'copied'],
    ['1 BIRT\n2 DATE 1820', 'none'],
  ])('rates the evidence of %j as %s', (lines, evidence) => {
    expect(readPerson(lines).evidence).toBe(evidence);
  });

  it('gives a marriage to both partners and finds siblings', () => {
    const tree = buildFamilyTree(
      parseRecords(
        [
          '0 @I1@ INDI\n1 NAME A //\n1 FAMS @F1@',
          '0 @I2@ INDI\n1 NAME B //\n1 FAMS @F1@',
          '0 @I3@ INDI\n1 NAME C //\n1 FAMC @F1@',
          '0 @I4@ INDI\n1 NAME D //\n1 FAMC @F1@',
          '0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I2@\n1 CHIL @I3@\n1 CHIL @I4@\n1 MARR\n2 DATE 1900',
        ].join('\n'),
      ),
    );
    const [a, b, c] = [...tree.people.values()];
    expect(a.events[0]).toMatchObject({ label: 'Marriage', partnerId: 'I2' });
    expect(b.events[0]).toMatchObject({ label: 'Marriage', partnerId: 'I1' });
    expect(siblingsOf(tree, c).map(({ name }) => name)).toEqual(['D']);
  });
});

describe('family links', () => {
  it('finds parents that only the family record mentions', () => {
    const tree = buildFamilyTree(
      parseRecords('0 @I1@ INDI\n1 NAME A //\n0 @I2@ INDI\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@'),
    );
    expect(tree.people.get('I1')?.parentFamilyIds).toEqual(['F1']);
    expect(tree.people.get('I2')?.partnerFamilyIds).toEqual(['F1']);
  });
});
