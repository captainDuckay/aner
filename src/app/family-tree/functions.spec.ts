import { describe, expect, it } from 'vite-plus/test';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import {
  associatedWith,
  buildFamilyTree,
  describeAssociate,
  describeOtherName,
  otherSiblingsOf,
  parentFamiliesOf,
  parentKindsOf,
  parentLinkOf,
  parentsOf,
  siblingsOf,
  withChosenParents,
} from './functions';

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
    ['1 SOUR x\n2 EVEN Smart Matching', 'otherTrees'],
    ['1 BIRT\n2 DATE 1820', 'none'],
  ])('rates the evidence of %j as %s', (lines, evidence) => {
    expect(readPerson(lines).evidence).toBe(evidence);
  });

  it('says nothing about the evidence of someone who is hidden', () => {
    const tree = buildFamilyTree(parseRecords('0 @I1@ INDI\n1 RESN privacy'));
    expect(tree.people.get('I1')?.evidence).toBeUndefined();
  });

  it.each([
    ['William/Windsor/', 'William Windsor'],
    ['Jens  /Holm/ Jr.', 'Jens Holm Jr.'],
    ['Jens /Holm/, Jr.', 'Jens Holm, Jr.'],
    ["Anna d'/Este/", "Anna d'Este"],
    ['/Holm/', 'Holm'],
    ['Karen //', 'Karen'],
  ])('reads the name %j as %s', (written, name) => {
    const tree = buildFamilyTree(parseRecords(`0 @I1@ INDI\n1 NAME ${written}`));
    expect(tree.people.get('I1')?.name).toBe(name);
  });

  it.each([
    [', , France', 'France'],
    ['London,England', 'London, England'],
    ['Ribe, Denmark', 'Ribe, Denmark'],
  ])('reads the place %j as %s', (written, place) => {
    expect(readPerson(`1 BIRT\n2 PLAC ${written}`).birth?.place).toBe(place);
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

describe('sources', () => {
  const linkIn = (lines: string) =>
    readPerson(`1 CENS\n2 SOUR Census\n${lines}`).events[0].references[0].link;

  it('leads to the record, however the program that wrote the file says where it is', () => {
    expect(linkIn('3 _LINK https://search.ancestry.com/collections/7602/records/9')).toBe(
      'https://search.ancestry.com/collections/7602/records/9',
    );
    expect(linkIn('3 _APID 1,6061::32975734')).toBe(
      'https://search.ancestry.com/cgi-bin/sse.dll?indiv=1&dbid=6061&h=32975734',
    );
    expect(linkIn('3 REF https://www.findmypast.co.uk/transcript?id=1')).toBe(
      'https://www.findmypast.co.uk/transcript?id=1',
    );
  });

  it.each([
    ['PAGE Year: 1901; Census Place: London, Ontario; Page: 8', 'Census 1901'],
    ['PAGE Page 8', 'Untitled source'],
  ])('calls a source without a name what its reference says: %s', (reference, title) => {
    expect(readPerson(`1 CENS\n2 SOUR\n3 ${reference}`).events[0].references).toMatchObject([
      { title },
    ]);
  });

  it('makes no link from something that is not an address on the web', () => {
    expect(linkIn('3 REF page 4')).toBe('');
    expect(linkIn('3 _LINK javascript:alert(1)')).toBe('');
    expect(linkIn('3 _APID 1,1030::0')).toBe('');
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

describe('names and people beside the family', () => {
  it('knows the titles and other names, but does not repeat what the name already says', () => {
    const person = readPerson('2 NPFX Sir\n2 NSFX [Captain]\n1 ALIA Jens Smed\n1 ALIA @I9@');
    expect(person.otherNames.map(({ name }) => name)).toEqual([
      'Sir Jens Holm, Captain',
      'Jens Smed',
    ]);
    const king = buildFamilyTree(
      parseRecords('0 @I1@ INDI\n1 NAME Malcolm // King of Scotland\n2 NSFX King of Scotland'),
    );
    expect([...king.people.values()][0].otherNames).toEqual([]);
  });

  it.each([
    ['5.5.1', '2 TYPE maiden', '2 TYPE Stage name'],
    ['7.0', '2 TYPE MAIDEN', '2 TYPE OTHER\n3 PHRASE Stage name'],
  ])('tells what kind of name each is, in version %s', (_, maiden, own) => {
    const person = readPerson(
      `2 _MARNM Lund\n1 NAME A /Smed/\n${maiden}\n1 NAME B //\n${own}\n1 NAME C //`,
    );
    expect(person.otherNames.map(describeOtherName)).toEqual([
      'A Smed (Maiden name)',
      'B (Stage name)',
      'C',
      'Lund (Married name)',
    ]);
  });

  it('knows a name change in any language, and a date told in words in version 7', () => {
    const { events } = readPerson(
      '1 EVEN Jens Dahl\n2 TYPE Navneforandring\n2 DATE\n3 PHRASE harvest 1905',
    );
    const event = events.find(({ tag }) => tag === 'EVEN');
    expect(event).toMatchObject({ label: 'Name change', detail: 'Jens Dahl' });
    expect(event?.date).toMatchObject({ text: 'harvest 1905', year: 1905 });
  });

  it('finds godparents and witnesses, whatever the program calls them', () => {
    const tree = buildFamilyTree(
      parseRecords(
        [
          '0 @I1@ INDI\n1 NAME Anna //\n1 ASSO @I2@\n2 RELA Godmother\n1 ASSO @I3@\n2 RELA Carried the child\n1 ASSO @I9@\n2 RELA Friend',
          '1 MARR\n2 ASSO @I3@\n3 ROLE WITN',
          '0 @I2@ INDI\n1 NAME Karen //\n1 SEX F',
          '0 @I3@ INDI\n1 NAME Bo //',
        ].join('\n'),
      ),
    );
    const [anna, karen] = tree.people.values();
    expect(
      anna.associates.map((associate) => {
        const other = tree.people.get(associate.personId);
        return other && `${describeAssociate(other, associate)}: ${other.name}`;
      }),
    ).toEqual(['Godmother: Karen', 'Carried the child: Bo', 'Witness: Bo']);
    expect(associatedWith(tree, karen).map(({ person }) => person.name)).toEqual(['Anna']);
  });
});

describe('how children belong to their parents', () => {
  const kindsIn = (family: string, person: string) => {
    const tree = buildFamilyTree(
      parseRecords(
        `0 @I1@ INDI\n1 NAME Anna //\n${person}\n0 @I2@ INDI\n0 @I3@ INDI\n0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@${family}`,
      ),
    );
    const anna = tree.people.get('I1');
    return anna && parentKindsOf(anna);
  };

  it('is by birth, unless the file says something else', () => {
    expect(kindsIn('', '1 FAMC @F1@')).toEqual({ father: 'birth', mother: 'birth' });
    expect(kindsIn('', '1 FAMC @F1@\n2 PEDI ADOPTED')).toEqual({
      father: 'adopted',
      mother: 'adopted',
    });
    expect(kindsIn('', '1 FAMC @F1@\n1 ADOP\n2 FAMC @F1@\n3 ADOP WIFE')).toEqual({
      father: 'birth',
      mother: 'adopted',
    });
  });

  it('can differ between the two parents', () => {
    expect(kindsIn('\n2 _FREL Step\n2 _MREL Natural', '1 FAMC @F1@')).toEqual({
      father: 'step',
      mother: 'birth',
    });
  });
});

describe('choosing which parents are shown', () => {
  const tree = buildFamilyTree(
    parseRecords(
      [
        '0 @I1@ INDI\n1 NAME Anna //\n1 FAMC @F1@\n1 FAMC @F2@\n2 PEDI adopted\n1 FAMC @F3@\n1 FAMC @F4@',
        ...[2, 3, 4, 5].map((id) => `0 @I${id}@ INDI`),
        '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@',
        '0 @F2@ FAM\n1 HUSB @I4@\n1 CHIL @I1@',
        '0 @F3@ FAM\n1 WIFE @I5@\n1 CHIL @I1@',
        '0 @F4@ FAM\n1 CHIL @I1@',
      ].join('\n'),
    ),
  );
  const annaWith = (familyId: string) => {
    const shown = withChosenParents(tree, new Map([['I1', familyId]]));
    const anna = shown.people.get('I1');
    if (!anna) throw new Error('Anna is missing');
    return { shown, anna };
  };

  it('shows the chosen parents, and how the person belongs to them', () => {
    const { shown, anna } = annaWith('F2');
    expect(parentsOf(shown, anna).father?.id).toBe('I4');
    expect(parentKindsOf(anna).father).toBe('adopted');
    expect(tree.people.get('I1')?.parentFamilyIds[0]).toBe('F1');
  });

  it('goes through every family with parents, and back to the first', () => {
    const nextAfter = (familyId: string) => {
      const { shown, anna } = annaWith(familyId);
      return parentFamiliesOf(shown, anna)[1].id;
    };
    expect(['F1', 'F2', 'F3'].map(nextAfter)).toEqual(['F2', 'F3', 'F1']);
  });

  it('leaves the tree alone when the family is no longer there', () => {
    expect(withChosenParents(tree, new Map([['I1', 'F9']]))).toBe(tree);
  });
});

describe('rebuilding after an edit', () => {
  const records = parseRecords(
    [
      '0 @S1@ SOUR\n1 TITL Church book',
      '0 @I1@ INDI\n1 NAME Karen /Holm/\n1 BIRT\n2 SOUR @S1@\n1 FAMS @F1@',
      '0 @I2@ INDI\n1 NAME Niels /Holm/\n1 FAMS @F1@',
      '0 @I3@ INDI\n1 NAME Ane /Holm/\n1 FAMC @F1@',
      '0 @I4@ INDI\n1 NAME Stranger',
      '0 @F1@ FAM\n1 WIFE @I1@\n1 HUSB @I2@\n1 CHIL @I3@\n1 MARR\n2 DATE 1880',
    ].join('\n'),
  );
  const replace = (id: string, lines: string) =>
    records.flatMap((record) => (record.id === id ? parseRecords(lines) : [record]));
  const peopleKept = (edited: typeof records) => {
    const before = buildFamilyTree(records);
    const after = buildFamilyTree(edited);
    return [...after.people.values()].filter((person) => before.people.get(person.id) === person);
  };

  it.each([
    ['a name', replace('I4', '0 @I4@ INDI\n1 NAME Friend')],
    ['a source', replace('S1', '0 @S1@ SOUR\n1 TITL Parish register')],
    ['a wedding', replace('F1', '0 @F1@ FAM\n1 WIFE @I1@\n1 CHIL @I3@\n1 MARR\n2 DATE 1890')],
    ['a removed partner', replace('I2', '')],
  ])('gives the same tree as reading everything again: %s', (_, edited) => {
    buildFamilyTree(records);
    const reread = parseRecords(writeGedcom(edited));
    expect(buildFamilyTree(edited)).toEqual(buildFamilyTree(reread));
  });

  it('only reads the people an edit touches', () => {
    const names = (people: ReturnType<typeof peopleKept>) => people.map(({ id }) => id);
    expect(names(peopleKept(replace('I4', '0 @I4@ INDI\n1 NAME Friend')))).toEqual([
      'I1',
      'I2',
      'I3',
    ]);
  });
});

describe('doubt about the parents', () => {
  const treeWith = (link: string, children = '\n1 CHIL @I1@') =>
    buildFamilyTree(
      parseRecords(
        [
          `0 @I1@ INDI\n1 NAME Anna //\n1 FAMC @F1@${link}\n1 FAMC @F2@`,
          '0 @I2@ INDI\n0 @I3@ INDI\n0 @I4@ INDI\n1 FAMC @F1@',
          `0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I4@${children}`,
          '0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I1@',
        ].join('\n'),
      ),
    );
  const annaIn = (tree: ReturnType<typeof treeWith>) => tree.people.get('I1')!;

  it.each([
    ['challenged', '\n2 STAT challenged\n2 NOTE A guess', 'A guess'],
    ['CHALLENGED', '\n2 STAT CHALLENGED\n3 PHRASE A guess\n2 NOTE By Bo', 'A guess\n\nBy Bo'],
  ])('reads %s as uncertain, with what is said about it', (_, link, note) => {
    const anna = annaIn(treeWith(link));
    expect(parentLinkOf(anna)).toEqual({ doubt: 'uncertain', note });
    expect(anna.parentFamilyIds).toEqual(['F1', 'F2']);
  });

  it('has none when the link is proved, or nothing is said', () => {
    expect(parentLinkOf(annaIn(treeWith('\n2 STAT proven'))).doubt).toBeUndefined();
    expect(parentLinkOf(annaIn(treeWith(''))).doubt).toBeUndefined();
  });

  it.each([
    ['listed in the family', '\n1 CHIL @I1@'],
    ['not listed in the family', ''],
  ])('leaves disproved parents out, also when the child is %s', (_, children) => {
    const tree = treeWith('\n2 STAT disproven', children);
    const anna = annaIn(tree);
    expect(parentsOf(tree, anna).father?.id).toBe('I3');
    expect(anna.parentFamilyIds).toEqual(['F2']);
    expect(anna.disprovedFamilyIds).toEqual(['F1']);
    expect(tree.families.get('F1')?.childIds).toEqual(['I4']);
    expect(siblingsOf(tree, tree.people.get('I4')!)).toEqual([]);
  });

  it('does not make siblings of the children in a family that is only possible', () => {
    const tree = buildFamilyTree(
      parseRecords(
        [
          '0 @I1@ INDI\n1 FAMC @F2@\n1 FAMC @F1@\n2 STAT challenged',
          '0 @I2@ INDI\n1 FAMS @F1@\n0 @I3@ INDI\n1 FAMS @F2@\n0 @I4@ INDI\n1 FAMC @F1@',
          '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I4@\n1 CHIL @I1@',
          '0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I1@',
        ].join('\n'),
      ),
    );
    expect(otherSiblingsOf(tree, annaIn(tree))).toEqual([]);
    expect(siblingsOf(tree, tree.people.get('I4')!)).toEqual([]);
  });

  it('is read again when only the child was changed', () => {
    const records = parseRecords(
      '0 @I1@ INDI\n1 FAMC @F1@\n0 @I2@ INDI\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
    );
    const [changed] = parseRecords('0 @I1@ INDI\n1 FAMC @F1@\n2 STAT disproven');
    expect(annaIn(buildFamilyTree(records)).parentFamilyIds).toEqual(['F1']);
    const after = buildFamilyTree([changed, ...records.slice(1)]);
    expect(after.families.get('F1')?.childIds).toEqual([]);
    expect(annaIn(buildFamilyTree(records)).parentFamilyIds).toEqual(['F1']);
  });
});
