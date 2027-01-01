import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { describeSite, writePersonPages } from './functions';

const family = [
  '0 @I1@ INDI\n1 NAME Søren /Ærø/\n1 SEX M\n1 BIRT\n2 DATE 9 NOV 1830\n2 PLAC Ribe, Denmark\n1 DEAT\n2 DATE ABT 1904\n1 FAMC @F1@',
  '0 @I2@ INDI\n1 NAME Ane /Ærø/\n1 BIRT\n2 DATE 1801\n1 NOTE Said </script><b>"yes"</b>\n1 FAMS @F1@',
  '0 @I3@ INDI\n1 RESN privacy\n1 FAMC @F1@',
  '0 @I4@ INDI\n1 NAME Only /Name/',
  '0 @F1@ FAM\n1 WIFE @I2@\n1 CHIL @I1@\n1 CHIL @I3@',
].join('\n');

const write = (
  gedcom: string,
  title = 'Ærø & co',
  address: string | undefined = 'https://family.example/',
) => {
  const tree = buildFamilyTree(parseRecords(gedcom));
  const pages = writePersonPages({ tree, title, address, thumbnails: {} });
  return new Map(pages.map(({ path, text }) => [path, text]));
};
const pages = write(family);
const soren = pages.get('people/soren-aero-I1/index.html') ?? '';
const factsIn = (page: string) =>
  JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(page)?.[1] ?? '{}');

describe('writePersonPages', () => {
  it('gives a page to those there is something to tell of, and to nobody private', () => {
    expect([...pages.keys()]).toEqual([
      'people/index.html',
      'people/ane-aero-I2/index.html',
      'people/soren-aero-I1/index.html',
    ]);
    expect([...pages.values()].join()).not.toContain('Private person');
    expect(pages.get('people/index.html')).toContain('Only Name');
  });

  it('puts the name, the years and the town in the title', () => {
    expect(soren).toContain('<title>Søren Ærø (1830 – c. 1904), Ribe – Ærø &amp; co</title>');
    expect(soren).toContain('<a href="../ane-aero-I2/">Ane Ærø</a>');
    expect(soren).toContain('href="../../#/tree/family/person/I1"');
  });

  it('tells search engines only the dates that are certain', () => {
    expect(factsIn(soren)).toMatchObject({
      name: 'Søren Ærø',
      birthDate: '1830-11-09',
      birthPlace: { name: 'Ribe, Denmark' },
      parent: [{ name: 'Ane Ærø', url: 'https://family.example/people/ane-aero-I2/' }],
    });
    expect(factsIn(soren)).not.toHaveProperty('deathDate');
  });

  it('tells search engines only the parents that are certain', () => {
    expect(factsIn(soren).parent).toHaveLength(1);
    const doubted = write(family.replace('1 FAMC @F1@', '1 FAMC @F1@\n2 STAT challenged'));
    const page = doubted.get('people/soren-aero-I1/index.html') ?? '';
    expect(factsIn(page).parent).toBeUndefined();
    expect(page).toContain('It is uncertain whether Søren was a child of Ane Ærø.');
    const mother = doubted.get('people/ane-aero-I2/index.html') ?? '';
    expect(JSON.stringify(factsIn(mother).children ?? [])).not.toContain('Søren');
  });

  it('says nothing that needs the address when it is not known', () => {
    const unplaced = writePersonPages({
      tree: buildFamilyTree(parseRecords(family)),
      title: 'Ærø',
      address: undefined,
      thumbnails: {},
    });
    const all = unplaced.map(({ text }) => text).join('');
    expect(all).not.toMatch(/canonical|og:url|undefined/);
    expect(all).toContain('"name":"Ane Ærø"');
  });

  it('writes what is in the tree as text', () => {
    const ane = pages.get('people/ane-aero-I2/index.html') ?? '';
    expect(ane).toContain('&quot;yes&quot;');
    expect(ane).not.toContain('<b>');
    const nasty = write('0 @I1@ INDI\n1 NAME </script><i>x\n1 BIRT\n2 DATE 1801');
    expect([...nasty.values()].join()).not.toContain('<i>');
  });

  it('divides many people between several lists that lead to each other', () => {
    const many = Array.from(
      { length: 501 },
      (_, index) => `0 @I${index}@ INDI\n1 NAME A /Name${String(index).padStart(3, '0')}/`,
    );
    const lists = write(many.join('\n'));
    expect([...lists.keys()]).toEqual(['people/index.html', 'people/list-2/index.html']);
    expect(lists.get('people/list-2/index.html')).toContain('<a href="../">Name000 – Name499</a>');
  });
});

describe('describeSite', () => {
  it('names the most common surnames', () => {
    expect(describeSite(buildFamilyTree(parseRecords(family)), 'The family')).toBe(
      'The family. A family tree with 3 people, among them Ærø and Name.',
    );
  });
});
