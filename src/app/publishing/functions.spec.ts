import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { hasCopies, leaveOutPrivate, prepareForPublic } from './functions';
import { PublishingChoices } from './models';

const now = new Date(2026, 5, 1);

const publish = (lines: readonly string[], choices: Partial<PublishingChoices> = {}) => {
  const records = parseRecords(['0 HEAD', ...lines, '0 TRLR'].join('\n'));
  const result = prepareForPublic(records, buildFamilyTree(records), {
    now,
    startId: undefined,
    includesNotes: true,
    includesAdditions: true,
    includesCopies: true,
    photoFiles: new Set(),
    ...choices,
  });
  return {
    ...result,
    written: writeGedcom(result.records),
    tree: buildFamilyTree(result.records),
    reasons: Object.fromEntries(
      result.privatePeople.map(({ person, reason }) => [person.id, reason]),
    ),
  };
};

const person = (id: string, name: string, ...lines: readonly string[]): readonly string[] => [
  `0 @${id}@ INDI`,
  `1 NAME ${name}`,
  ...lines,
];
const born = (date: string) => ['1 BIRT', `2 DATE ${date}`];
const died = (date: string) => ['1 DEAT', `2 DATE ${date}`];

describe('who is private', () => {
  const reasonFor = (...lines: readonly string[]) =>
    publish(person('I1', 'Someone /Linden/', ...lines)).reasons['I1'];

  it.each([
    ['died long ago', died('2015'), undefined],
    ['died ten years ago', died('2016'), 'recentDeath'],
    ['died this year', died('2 MAR 2026'), 'recentDeath'],
    ['may have died lately', died('AFT 1950'), 'undatedDeath'],
    ['died somewhere in a long period', died('BET 1990 AND 2020'), 'recentDeath'],
    ['died without a date', ['1 DEAT Y'], 'undatedDeath'],
    ['died without a date, but was buried', ['1 DEAT Y', '1 BURI', '2 DATE 1960'], undefined],
    ['died without a date, born long ago', [...born('1850'), '1 DEAT Y'], undefined],
    ['died before being born', [...born('1985'), ...died('1897')], 'undatedDeath'],
    ['born lately', born('1990'), 'maybeAlive'],
    ['born 110 years ago', born('1916'), 'maybeAlive'],
    ['born longer ago than anyone lives', born('1915'), undefined],
    ['born at some point after a year', born('AFT 1900'), 'undated'],
    ['has a wrong date beside the birth', [...born('1990'), '1 RESI', '2 DATE 1890'], 'maybeAlive'],
    ['seen long ago', ['1 CENS', '2 DATE 1880'], undefined],
    ['no dates at all', [], 'undated'],
    ['marked as private', ['1 RESN privacy', ...died('1850')], 'confidential'],
    ['released by the owner', ['1 _ANERPUBLIC Y', ...born('1990')], undefined],
    ['from a story', born('19 BBY'), undefined],
  ])('%s', (_, lines, expected) => {
    expect(reasonFor(...lines)).toBe(expected);
  });

  const relatives = (parentLines: readonly string[], childLines: readonly string[]) =>
    publish([
      ...person('I1', 'Parent', ...parentLines, '1 FAMS @F1@'),
      ...person('I2', 'Child', ...childLines, '1 FAMC @F1@'),
      ...person('I3', 'Sibling', '1 FAMC @F1@'),
      '0 @F1@ FAM',
      '1 HUSB @I1@',
      '1 CHIL @I2@',
      '1 CHIL @I3@',
    ]).reasons;

  it('learns from children, and from them about their siblings', () => {
    expect(relatives([], born('1750'))).toEqual({});
  });

  it('learns from the death of a parent', () => {
    expect(relatives(died('1870'), [])).toEqual({});
  });

  it('does not call the children of someone old dead', () => {
    expect(relatives([...born('1905'), ...died('1990')], [])).toEqual({
      I2: 'maybeAlive',
      I3: 'maybeAlive',
    });
  });

  it('does not count an adoptive parent as a sign of when the child was born', () => {
    expect(relatives(died('1870'), ['1 FAMC @F1@', '2 PEDI adopted'])).toEqual({ I2: 'undated' });
  });

  it.each(['challenged', 'disproven'])('learns nothing from parents that are %s', (status) => {
    expect(relatives(died('1870'), ['1 FAMC @F1@', `2 STAT ${status}`])).toEqual({
      I2: 'undated',
    });
  });
});

describe('disproved parents', () => {
  const { records, reasons } = publish([
    ...person('I1', 'Anna /Holm/', ...born('1850'), ...died('1900'), '1 FAMC @F1@'),
    '2 STAT disproven',
    '2 NOTE Nora says so',
    '2 NOTE The baptism names another father',
    ...person('I2', 'Otto /Berg/', ...born('1820'), ...died('1880'), '1 FAMS @F1@'),
    ...person('I3', 'Nora /Berg/', ...born('1990'), '1 FAMC @F1@'),
    '0 @F1@ FAM',
    '1 HUSB @I2@',
    '1 CHIL @I3@',
  ]);

  it('stay known in public, without what names someone private', () => {
    expect(reasons).toEqual({ I3: 'maybeAlive' });
    const text = writeGedcom(records);
    expect(text).toContain('2 STAT disproven');
    expect(text).toContain('The baptism names another father');
    expect(text).not.toContain('Nora');
  });

  it.each([false, true])('do not become the parents of someone private', (keepsEveryone) => {
    const { tree, reasons } = publish(
      [
        ...person('I1', 'Nora /Berg/', ...born('1990')),
        '1 FAMC @F1@',
        '2 STAT disproven',
        '1 FAMC @F2@',
        '1 FAMS @F3@',
        ...person('I2', 'Otto /Berg/', ...born('1820'), ...died('1880'), '1 FAMS @F1@'),
        ...person('I3', 'Emil /Holm/', ...born('1940'), ...died('1999'), '1 FAMS @F2@'),
        ...person('I4', 'Hans /Lund/', ...born('1960'), ...died('2001'), '1 FAMS @F3@'),
        '0 @F1@ FAM',
        '1 HUSB @I2@',
        '1 CHIL @I1@',
        '0 @F2@ FAM',
        '1 HUSB @I3@',
        '1 CHIL @I1@',
        '0 @F3@ FAM',
        '1 HUSB @I4@',
        '1 WIFE @I1@',
      ],
      { keepsEveryone },
    );
    expect(reasons).toEqual({ I1: 'maybeAlive' });
    expect(tree.people.get('I1')?.parentFamilyIds).toEqual(['F2']);
    expect(tree.families.get('F1')?.childIds).toEqual([]);
  });

  it('are no reason to keep a place for someone private', () => {
    const { tree } = publish([
      ...person('I1', 'Anna /Holm/', ...born('1850'), ...died('1900')),
      '1 FAMC @F1@',
      '2 STAT disproven',
      '1 FAMC @F2@',
      ...person('I2', 'Otto /Berg/', '1 RESN privacy', '1 FAMS @F1@', '1 FAMS @F2@'),
      ...person('I3', 'Nora /Berg/', ...born('1990'), '1 FAMC @F2@', '1 FAMC @F1@'),
      '2 STAT disproven',
      '0 @F1@ FAM',
      '1 HUSB @I2@',
      '1 CHIL @I1@',
      '1 CHIL @I3@',
      '0 @F2@ FAM',
      '1 HUSB @I2@',
      '1 CHIL @I1@',
      '1 CHIL @I3@',
    ]);
    expect([...tree.people.keys()]).toEqual(['I1']);
  });
});

describe('notes about other possible parents', () => {
  it('do not name someone private in that family', () => {
    const { written } = publish([
      ...person('I1', 'Anna /Holm/', ...born('1850'), ...died('1900'), '1 FAMC @F1@'),
      '1 FAMC @F2@',
      '2 STAT challenged',
      '2 NOTE Nora says so',
      ...person('I2', 'Hans /Holm/', ...born('1820'), ...died('1880'), '1 FAMS @F1@'),
      ...person('I3', 'Otto /Berg/', ...born('1820'), ...died('1880'), '1 FAMS @F2@'),
      ...person('I4', 'Nora /Berg/', ...born('1990'), '1 FAMC @F2@'),
      '0 @F1@ FAM',
      '1 HUSB @I2@',
      '1 CHIL @I1@',
      '0 @F2@ FAM',
      '1 HUSB @I3@',
      '1 CHIL @I4@',
      '1 CHIL @I1@',
    ]);
    expect(written).toContain('2 STAT challenged');
    expect(written).not.toContain('Nora');
  });
});

describe('prepareForPublic', () => {
  const family = [
    ...person('I1', 'Nora Secret /Berg/', ...born('4 JUN 1988')),
    '1 SEX F',
    '1 OCCU Secret work',
    '1 PHON Secret number',
    '1 NOTE @N1@',
    '1 OBJE',
    '2 FILE together.jpg',
    '1 FAMC @F1@',
    '2 PEDI adopted',
    ...person('I2', 'Emil /Berg/', ...born('1955'), '1 FAMC @F2@', '1 FAMS @F1@'),
    ...person('I3', 'Secret /Holm/', ...born('1956'), '1 FAMC @F3@', '1 FAMS @F1@'),
    ...person('I4', 'Otto /Berg/', ...born('1890'), ...died('1960'), '1 FAMS @F2@'),
    '1 NAME Otto /Bjerg/',
    '2 TYPE aka',
    '1 NOTE His granddaughter Nora has his watch.',
    '1 NOTE He never liked the sea.',
    '1 NOTE Emil Berg told me this.',
    '1 NOTE Church book, page 7',
    '2 _ANERSEARCH 1 MAY 2026',
    '1 _ANERSKIP birth',
    '1 PHON Secret number',
    '1 ASSO @I1@',
    '2 RELA Godparent',
    '1 RESI',
    '2 DATE 1950',
    '2 NOTE Lived with Berg, Emil',
    '1 EVEN',
    '2 RESN confidential',
    '2 NOTE Secret event',
    '1 OBJE',
    '2 FILE otto.jpg',
    '1 OBJE',
    '2 FILE together.jpg',
    '2 TITL Everyone',
    '1 OBJE',
    '2 FILE visit.jpg',
    '2 TITL Otto and Nora',
    ...person('I5', 'Asta /Berg/', ...died('1970'), '1 FAMS @F2@'),
    ...person('I6', 'Karl /Holm/', ...died('1980'), '1 FAMS @F3@', '1 SOUR @S1@', '1 SOUR @S2@'),
    ...person('I7', 'Secret sibling', ...born('1990'), '1 FAMC @F1@'),
    ...person('I8', 'Secret widow', ...born('1930'), '1 FAMS @F3@'),
    '0 @F1@ FAM',
    '1 HUSB @I2@',
    '1 WIFE @I3@',
    '1 CHIL @I1@',
    '2 _FREL Adopted',
    '1 CHIL @I7@',
    '1 MARR',
    '2 PLAC Secret place',
    '0 @F2@ FAM',
    '1 HUSB @I4@',
    '1 WIFE @I5@',
    '1 CHIL @I2@',
    '2 _FREL Adopted',
    '1 MARR',
    '2 PLAC Varde',
    '0 @F3@ FAM',
    '1 HUSB @I6@',
    '1 WIFE @I8@',
    '1 CHIL @I3@',
    '0 @N1@ NOTE Secret address',
    '0 @S1@ SOUR',
    '1 TITL Church book of Varde',
    '0 @S2@ SOUR',
    '1 TITL Letters to Nora Berg',
    '0 @S3@ SOUR',
    '1 TITL Secret source',
  ];
  const photoFiles = new Set(['otto.jpg', 'together.jpg', 'visit.jpg']);
  const { written, tree, withheldTexts, privatePeople, ...result } = publish(family, {
    startId: 'I1',
    photoFiles,
  });

  it('leaves nothing behind about someone private', () => {
    for (const trace of ['Secret', 'Nora', 'Emil', '1988', 'dopted', '1955', 'SEX', 'PHON']) {
      expect(written).not.toContain(trace);
    }
    expect(tree.people.get('I2')?.name).toBe('Private person');
  });

  it('keeps what it can about the others', () => {
    expect(written).toContain('Otto /Berg/');
    expect(written).toContain('He never liked the sea.');
    expect(written).toContain('Church book of Varde');
    expect(tree.families.get('F2')?.events[0].place).toBe('Varde');
    expect(result.publicCount).toBe(3);
  });

  it('keeps private people only where they hold the tree together', () => {
    expect([...tree.people.keys()]).toEqual(['I1', 'I2', 'I3', 'I4', 'I5', 'I6']);
    expect(tree.families.get('F1')?.childIds).toEqual(['I1']);
    expect(tree.families.get('F3')).toMatchObject({ fatherId: 'I6', childIds: ['I3'] });
    expect(
      privatePeople.filter(({ isLeftOut }) => isLeftOut).map(({ person: { id } }) => id),
    ).toEqual(['I7', 'I8']);
  });

  it('tells which texts it left out', () => {
    expect(withheldTexts.map(({ person: about, text }) => [about?.id, text])).toEqual([
      ['I4', 'His granddaughter Nora has his watch.'],
      ['I4', 'Emil Berg told me this.'],
      ['I4', 'Lived with Berg, Emil'],
      ['I4', 'Otto and Nora'],
      [undefined, 'Letters to Nora Berg'],
    ]);
  });

  it('leaves out what is only for the one who works on the tree', () => {
    expect(written).not.toMatch(/_ANER|Church book, page 7/);
  });

  it('leaves out photos that someone private is also in', () => {
    expect(result.photoFiles).toEqual(['otto.jpg']);
    expect(publish(family).photoFiles).toEqual([]);
  });

  it('can leave out every note', () => {
    expect(publish(family, { includesNotes: false }).written).not.toContain('NOTE');
  });

  it('shows someone again when the owner has released them', () => {
    const released = publish([...family, ...person('I9', 'Ida', '1 _ANERPUBLIC Y')]);
    expect(released.written).toContain('Ida');
    expect(released.written).not.toContain('_ANERPUBLIC');
  });

  it('points only to what is there', () => {
    const ids = new Set(result.records.map(({ id }) => id));
    const pointers = [...written.matchAll(/^[1-9]\d* \w+ @([^@]+)@$/gm)].map(([, id]) => id);
    expect(pointers.filter((id) => !ids.has(id))).toEqual([]);
  });
});

describe('names that many people share', () => {
  const grandson = person('I1', 'Hans /Holm/', ...born('1990'));
  const note = (name: string, text: string) =>
    publish([
      ...grandson,
      '1 FAMC @F1@',
      ...person('I2', name, ...died('1950'), '1 FAMS @F1@', `1 NOTE ${text}`),
      ...person('I3', 'Hans /Holm/', ...died('1850'), '1 NOTE A letter to Hans Holm.'),
      '0 @F1@ FAM',
      '1 HUSB @I2@',
      '1 CHIL @I1@',
    ]).written;

  it('keeps a text about someone with the same name as a private person', () => {
    expect(note('Hans /Holm/', 'Hans Holm was a smith.')).toContain('was a smith');
    expect(note('Ole /Holm/', 'A smith.')).toContain('A letter to Hans Holm.');
  });

  it('does not take a month for a name', () => {
    const { written, withheldTexts } = publish([
      ...person('I1', 'Jan /Holm/', ...born('1990'), '1 FAMC @F1@'),
      ...person('I2', 'Ole /Holm/', ...died('7 JAN 1950'), '1 FAMS @F1@'),
      '1 CENS',
      '2 DATE (when Jan was born)',
      '0 @F1@ FAM',
      '1 HUSB @I2@',
      '1 CHIL @I1@',
    ]);
    expect(written).toContain('7 JAN 1950');
    expect(withheldTexts.map(({ text }) => text)).toEqual(['(when Jan was born)']);
  });

  it('still hides the name where close family is likely to be meant', () => {
    expect(note('Ole /Holm/', 'Father of Hans Holm in Ribe.')).not.toContain('Ribe');
    expect(note('Ole /Holm/', 'Lived with Hans in Ribe.')).not.toContain('Ribe');
  });
});

describe('when something was added', () => {
  const dated = [
    ...person('I1', 'Karen /Holm/', ...born('1845'), '2 _ANERADDED 3 JAN 2026'),
    '1 NOTE Clara told me',
    '2 _ANERADDED 4 FEB 2026',
    '1 FAMS @F1@',
    '2 _ANERADDED 5 MAR 2026',
    '1 _ANERADDED by Clara',
    '1 CHAN',
    '2 DATE 6 APR 2026',
    ...person('I2', 'Clara /Holm/', ...born('1990'), '2 _ANERADDED 7 MAY 2026'),
    '1 FAMC @F1@',
    '1 _ANERADDED 7 MAY 2026',
    ...person('I3', 'Jan /Holm/', ...born('1991'), '1 FAMC @F1@'),
    '0 @F1@ FAM',
    '1 WIFE @I1@',
    '1 CHIL @I2@',
    '1 CHIL @I3@',
  ];

  it('is told only for what everyone can see', () => {
    const { written, withheldTexts } = publish(dated);
    expect(written.match(/_ANERADDED.*/g)).toEqual(['_ANERADDED 3 JAN 2026']);
    expect(withheldTexts.map(({ text }) => text)).toEqual(['Clara told me']);
  });

  it.each([
    ['a place', ['2 PLAC With Clara Holm']],
    ['a line of an address', ['2 ADDR', '3 ADR1 With Clara Holm']],
    ['a source of its own', ['2 SOUR @S1@']],
  ])('is not told for a fact when %s was all it said, and is withheld', (_, lines) => {
    const { written } = publish([
      ...dated.slice(0, 5),
      '1 RESI ',
      ...lines,
      '2 _ANERADDED 8 JUN 2026',
      '1 OCCU Weaver',
      '2 NOTE With Clara Holm',
      '2 _ANERADDED 9 JUN 2026',
      ...dated.slice(5),
      '0 @S1@ SOUR',
      '1 TITL Letters from Clara Holm',
    ]);
    expect(written).not.toContain('8 JUN 2026');
    expect(written).toContain('1 OCCU Weaver\n2 _ANERADDED 9 JUN 2026');
  });

  it('is left out when the owner wants that', () => {
    expect(publish(dated, { includesAdditions: false }).written).not.toContain('_ANER');
  });
});

describe('copies of sources', () => {
  const lines = [
    ...person('I1', 'Otto /Berg/', ...died('1960')),
    '2 SOUR @S1@',
    '3 PAGE Page 4',
    '3 OBJE',
    '4 FILE burial.jpg',
    '4 _ANERADDED 31 DEC 2026',
    '1 OBJE',
    '2 FILE otto.jpg',
    ...person('I2', 'Nora /Berg/', ...born('1988'), '1 SOUR @S2@', '1 NOTE @N1@'),
    ...person('I3', 'Asta /Berg/', ...died('1970'), '1 SOUR @S2@', '1 SOUR @S3@'),
    '0 @S1@ SOUR',
    '1 TITL Church book',
    '1 OBJE',
    '2 FILE cover.jpg',
    '0 @S2@ SOUR',
    '1 TITL Letters',
    '1 OBJE @O1@',
    '0 @O1@ OBJE',
    '1 FILE letter.jpg',
    '1 SOUR @S2@',
    '0 @N1@ NOTE From her diary',
    '1 SOUR @S3@',
    '0 @S3@ SOUR',
    '1 TITL Diary',
    '1 OBJE',
    '2 FILE diary.jpg',
  ];
  const photoFiles = new Set(['burial.jpg', 'otto.jpg', 'cover.jpg', 'letter.jpg', 'diary.jpg']);

  it('are left out unless they are wanted, and the reference stays', () => {
    const { photoFiles: files, written } = publish(lines, { photoFiles, includesCopies: false });
    expect(files).toEqual(['otto.jpg']);
    expect(written).toContain('3 PAGE Page 4');
    expect(written).not.toMatch(/burial|cover|letter|diary|_ANERADDED/);
  });

  it('never show what a source about someone private has', () => {
    const { photoFiles: files, written } = publish(lines, { photoFiles });
    expect(files).toEqual(['burial.jpg', 'otto.jpg', 'cover.jpg']);
    expect(written).not.toMatch(/letter|diary/);
  });

  it('are found wherever a source is, so the owner is always asked', () => {
    const name = [
      ...person('I1', 'Otto', '2 SOUR Letter', '3 OBJE', '4 FILE otto.jpg'),
      ...died('1960'),
    ];
    expect(hasCopies(publish(name, { photoFiles }).records)).toBe(true);
    expect(hasCopies(publish(name, { photoFiles, includesCopies: false }).records)).toBe(false);
  });
});

describe('a copy for the family', () => {
  const records = parseRecords(
    [
      '0 HEAD',
      '1 FILE Exported from the Secret web site',
      '1 _ROOT @I1@',
      '0 @U1@ SUBM',
      '1 NAME Secret submitter',
      ...person('I1', 'Secret Nora /Holm/', ...born('1990'), '1 NOTE @N1@', '1 FAMC @F1@'),
      ...person('I2', 'Hans /Holm/', ...died('2001'), '1 FAMS @F1@'),
      '1 NOTE Nora Holm has his watch.',
      '1 NOTE He was a smith.',
      '1 OBJE',
      '2 FILE hans.jpg',
      ...person('I3', 'Secret mother', ...born('AFT 1900'), '1 FAMS @F1@'),
      ...person('I4', 'Secret uncle', ...born('1940'), ...died('2020')),
      ...person('I5', 'Secret aunt', '1 RESN privacy', ...died('1850')),
      ...person('I6', 'Secret friend', ...born('1990'), '1 RESI', '2 DATE 1890'),
      '0 @F1@ FAM',
      '1 HUSB @I2@',
      '1 WIFE @I3@',
      '1 CHIL @I1@',
      '1 MARR',
      '2 PLAC Secret place',
      '0 @N1@ NOTE Secret address',
      '0 TRLR',
    ].join('\n'),
  );
  const copy = leaveOutPrivate(records, buildFamilyTree(records), now);
  const written = writeGedcom(copy.records);

  it('hides the same people as a website, and texts that name them', () => {
    expect(written).not.toMatch(/Secret|Nora|AFT 1900/);
    expect(copy.privatePeople.map(({ person: { id } }) => id)).toEqual([
      'I1',
      'I3',
      'I4',
      'I5',
      'I6',
    ]);
  });

  it('keeps everyone in their place, and all it can about the others', () => {
    const tree = buildFamilyTree(copy.records);
    expect(tree.people.size).toBe(6);
    expect(tree.families.get('F1')).toMatchObject({
      fatherId: 'I2',
      motherId: 'I3',
      childIds: ['I1'],
    });
    expect(written).toContain('He was a smith.');
    expect(written).toContain('hans.jpg');
    expect(written).toContain('1 _ROOT @I1@');
  });
});
