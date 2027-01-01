import { describe, expect, it } from 'vite-plus/test';
import {
  describePerson,
  describeTree,
  findPage,
  findPerson,
  findReference,
  listPagesWithoutCopy,
  listNextSteps,
  readInFull,
  searchSources,
} from '../agent-answers/functions';
import { openTree } from '../agent-answers/testing';
import { writeGedcom } from '../gedcom/functions';
import { addCopies } from '../source-copies/functions';
import {
  planConnection,
  planDisconnection,
  planEvent,
  planFile,
  planHighlights,
  planEntryRemoval,
  planHiddenStep,
  planMerge,
  planName,
  planNewPerson,
  planNote,
  planParentJudgement,
  planParentKind,
  planPersonFacts,
  planRemoval,
  planRepeatedSources,
  planSearch,
  planShownSteps,
  planSource,
  planStartPerson,
  planUnusedSources,
} from './functions';
import { PlannedChange } from './models';

const family = [
  '0 @I1@ INDI\n1 NAME Karen /Lund/\n1 SEX F\n1 BIRT\n2 DATE 4 MAR 1840\n2 _KEEP this\n1 FAMS @F1@\n1 FAMS @F2@',
  '0 @I2@ INDI\n1 NAME Peder /Holm/\n1 SEX M\n1 FAMS @F1@',
  '0 @I3@ INDI\n1 NAME Jens /Dahl/\n1 SEX M\n1 FAMS @F2@',
  '0 @I4@ INDI\n1 NAME Anna /Holm/\n1 SEX F\n1 FAMC @F1@',
  '0 @I5@ INDI\n1 NAME Ole /Vang/\n1 SEX M',
  '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I1@\n1 CHIL @I4@',
  '0 @F2@ FAM\n1 HUSB @I3@\n1 WIFE @I1@',
].join('\n');

const open = openTree(family);
const apply = (from: typeof open, { change }: PlannedChange) =>
  openTree(writeGedcom(change(from.records)));
const after = (plan: PlannedChange) => apply(open, plan);
const read = (from: typeof open, id: string) => describePerson(from, findPerson(from, id));

describe('what an agent can change', () => {
  it('adds a child to the parents it names, and asks when there are several', () => {
    const facts = { givenName: 'Niels', surname: 'Dahl', birthDate: '2 May 1871' };
    const link = { personId: 'I1', relation: 'child' } as const;
    expect(() => planNewPerson(open, link, facts)).toThrow('otherParentId');
    const plan = planNewPerson(open, { ...link, otherParentId: 'I3' }, facts);
    const changed = after(plan);
    expect(describePerson(changed, findPerson(changed, plan.personId ?? ''))).toMatchObject({
      name: 'Niels Dahl',
      father: { id: 'I3' },
      mother: { id: 'I1' },
    });
  });

  it('does not add anybody twice, or a second father', () => {
    const child = { personId: 'I2', relation: 'child' } as const;
    expect(() => planNewPerson(open, child, { givenName: 'Anna', surname: 'Holm' })).toThrow(
      'already in the tree',
    );
    const father = { personId: 'I4', relation: 'father' } as const;
    expect(() => planNewPerson(open, father, { givenName: 'Hans' })).toThrow('Peder Holm (I2)');
  });

  it('connects people, but nobody to their own child as a child', () => {
    const plan = planConnection(open, { personId: 'I4', relation: 'partner' }, 'I5');
    const changed = after(plan);
    expect(describePerson(changed, findPerson(changed, 'I5')).families).toEqual([
      { partner: { id: 'I4', name: 'Anna Holm' } },
    ]);
    expect(() =>
      planConnection(open, { personId: 'I4', relation: 'child', otherParentId: 'unknown' }, 'I1'),
    ).toThrow('cannot become');
  });

  it('says how certain the parents are, and why', () => {
    const judge = (answer: 'yes' | 'uncertain' | 'no', from = open, reason?: string) =>
      openTree(
        writeGedcom(planParentJudgement(from, 'I4', { answer, reason }).change(from.records)),
      );
    const describeAnna = (tree: typeof open) => describePerson(tree, findPerson(tree, 'I4'));
    const doubted = judge('uncertain', open, 'No baptism found');
    expect(describeAnna(doubted)).toMatchObject({
      father: { id: 'I2' },
      areParentsUncertain: true,
      noteAboutParents: 'No baptism found',
    });
    const disproved = judge('no', doubted);
    expect(describeAnna(disproved).father).toBeUndefined();
    expect(describeAnna(disproved).disprovedParents).toMatchObject([
      { parents: [{ id: 'I2' }, { id: 'I1' }], note: 'No baptism found' },
    ]);
    expect(describeAnna(judge('yes', disproved)).father?.id).toBe('I2');
    expect(() => planParentJudgement(open, 'I5', { answer: 'no' })).toThrow('no parents');
  });

  it('does not judge a family that only tells who the siblings are', () => {
    const facts = { givenName: 'Niels', surname: 'Vang' };
    const withSibling = after(planNewPerson(open, { personId: 'I5', relation: 'sibling' }, facts));
    expect(() => planParentJudgement(withSibling, 'I5', { answer: 'no' })).toThrow('no parents');
  });

  it('does not bring a new partner or child into a family with only a disproved child', () => {
    const lone = openTree(
      [
        '0 @I1@ INDI\n1 NAME Peder /Holm/\n1 SEX M\n1 FAMS @F1@',
        '0 @I2@ INDI\n1 NAME Anna /Holm/\n1 FAMC @F1@\n2 STAT disproven',
        '0 @F1@ FAM\n1 HUSB @I1@\n1 CHIL @I2@',
      ].join('\n'),
    );
    for (const relation of ['partner', 'child'] as const) {
      const plan = planNewPerson(lone, { personId: 'I1', relation }, { givenName: 'Karen' });
      const { tree } = openTree(writeGedcom(plan.change(lone.records)));
      expect(tree.families.get('F1')).toMatchObject({ motherId: undefined, childIds: [] });
      expect(tree.people.get('I1')?.partnerFamilyIds).toHaveLength(2);
    }
  });

  it('corrects only what it was told, and says when a date is not understood', () => {
    const changed = after(planPersonFacts(open, 'I1', { birthPlace: 'Skagen, Denmark' }));
    const { birth } = findPerson(changed, 'I1');
    expect([birth?.date?.text, birth?.place]).toEqual(['4 Mar 1840', 'Skagen, Denmark']);
    expect(writeGedcom(changed.records)).toContain('2 _KEEP this');
    expect(() => planPersonFacts(open, 'I1', { deathDate: 'some day' })).toThrow('not understood');
  });

  it('adds another name, of a kind it knows or in its own words', () => {
    const namesAfter = (kind: string) =>
      findPerson(
        after(planName(open, 'I1', undefined, { givenName: 'Karen', surname: 'Holm', kind })),
        'I1',
      ).otherNames;
    expect(namesAfter('married')).toMatchObject([{ name: 'Karen Holm', kind: 'Married name' }]);
    expect(namesAfter('Farm name')).toMatchObject([{ name: 'Karen Holm', kind: 'Farm name' }]);
    expect(() => planName(open, 'I1', undefined, {})).toThrow('at least');
  });

  it('writes an event with a source, corrects it and removes it', () => {
    const baptism = { type: 'baptism', date: '12 April 1840', sources: [{ title: 'Church book' }] };
    const changed = after(planEvent(open, 'I1', undefined, baptism as { type: 'baptism' }));
    const find = () =>
      describePerson(changed, findPerson(changed, 'I1')).events?.find(
        ({ type }) => type === 'baptism',
      );
    expect(find()).toMatchObject({ date: '12 Apr 1840', sources: [{ title: 'Church book' }] });

    const eventId = find()?.eventId ?? '';
    const corrected = openTree(
      writeGedcom(planEvent(changed, 'I1', eventId, { place: 'Skagen' }).change(changed.records)),
    );
    expect(
      describePerson(corrected, findPerson(corrected, 'I1')).events?.find(
        ({ type }) => type === 'baptism',
      ),
    ).toMatchObject({
      date: '12 Apr 1840',
      place: 'Skagen',
      sources: [{ title: 'Church book' }],
    });

    const removed = planEntryRemoval(changed, 'I1', eventId).change(changed.records);
    expect(writeGedcom(removed)).not.toContain('CHR');
  });

  it('asks who a marriage was with, and does not write a second birth', () => {
    expect(() => planEvent(open, 'I1', undefined, { type: 'marriage' })).toThrow('partnerId');
    expect(() => planEvent(open, 'I5', undefined, { type: 'marriage' })).toThrow('no partner');
    expect(() => planEvent(open, 'I1', undefined, { type: 'birth' })).toThrow('already');
    const changed = after(planEvent(open, 'I1', undefined, { type: 'marriage', partnerId: 'I3' }));
    expect(findPerson(changed, 'I3').events.map(({ tag }) => tag)).toContain('MARR');
  });

  it('writes notes and searches, and removes a person', () => {
    const noted = after(planNote(open, 'I1', undefined, 'Was a midwife.'));
    expect(findPerson(noted, 'I1').notes.map(({ text }) => text)).toEqual(['Was a midwife.']);
    const searched = after(planSearch(open, 'I1', undefined, { place: 'Census 1880' }));
    expect(findPerson(searched, 'I1').searches[0]).toMatchObject({ place: 'Census 1880' });
    expect(after(planRemoval(open, 'I5')).tree.people.size).toBe(4);
    expect(() => planNote(open, 'I1', undefined, ' ')).toThrow('empty');
  });

  it('corrects and removes names, notes and searches by their id', () => {
    const full = [
      planName(open, 'I1', undefined, { givenName: 'Karen', surname: 'Holm', kind: 'married' }),
      planNote(open, 'I1', undefined, 'Was a midwife.'),
      planSearch(open, 'I1', undefined, { place: 'Census 1880', date: '3 May 2026' }),
    ].reduce(apply, open);
    const { otherNames, notes, searches } = read(full, 'I1');
    const [nameId, noteId, searchId] = [
      otherNames?.[0].nameId ?? '',
      notes?.[0].noteId ?? '',
      searches?.[0].searchId ?? '',
    ];
    const renamed = apply(full, planName(full, 'I1', nameId, { surname: 'Dahl' }));
    expect(read(renamed, 'I1').otherNames).toMatchObject([
      { name: 'Karen Dahl', kind: 'Married name' },
    ]);
    const noted = apply(full, planNote(full, 'I1', noteId, 'Was a teacher.'));
    expect(read(noted, 'I1').notes).toMatchObject([{ text: 'Was a teacher.' }]);
    expect(() => planNote(noted, 'I1', noteId, 'Again')).toThrow('Use getPerson');
    const searched = apply(full, planSearch(full, 'I1', searchId, { result: 'A widow' }));
    expect(read(searched, 'I1').searches).toMatchObject([
      { place: 'Census 1880', result: 'A widow', date: '3 May 2026' },
    ]);
    expect(() => planSearch(open, 'I1', undefined, {})).toThrow('place');
    for (const [id, part] of [
      [nameId, 'otherNames'],
      [noteId, 'notes'],
      [searchId, 'searches'],
    ] as const) {
      expect(read(apply(full, planEntryRemoval(full, 'I1', id)), 'I1')[part]).toBeUndefined();
    }
  });

  it('does not replace a long text that was only read in part', () => {
    const story = 'She moved again. '.repeat(50).trim();
    const long = [
      planNote(open, 'I1', undefined, story),
      planEvent(open, 'I1', undefined, { type: 'census', note: story }),
    ].reduce(apply, open);
    const person = read(long, 'I1');
    const noteId = person.notes?.[0].noteId ?? '';
    const eventId = person.events?.find(({ type }) => type === 'census')?.eventId ?? '';
    expect(person.notes?.[0].text).toMatch(/…$/);
    expect(() => planNote(long, 'I1', noteId, 'Short')).toThrow('readInFull');
    expect(() => planEvent(long, 'I1', eventId, { note: 'Short' })).toThrow('readInFull');
    expect(() => planEvent(long, 'I1', eventId, { place: 'Skagen' })).not.toThrow();

    const karen = findPerson(long, 'I1');
    const whole = readInFull(long, karen, noteId) as { noteId: string; text: string };
    expect(whole.text).toBe(story);
    const replaced = apply(long, planNote(long, 'I1', whole.noteId, `${story} Then she died.`));
    expect(findPerson(replaced, 'I1').notes[0].text).toBe(`${story} Then she died.`);
    const event = readInFull(long, karen, eventId) as { eventId: string; notes: string[] };
    expect(event.notes).toEqual([story]);
    expect(() => planEvent(long, 'I1', event.eventId, { note: 'Short' })).not.toThrow();
  });

  it('corrects and removes one source of an event, and keeps the others', () => {
    const sources = [{ title: 'Church book', page: '12' }, { title: 'Census 1845' }];
    const cited = after(planEvent(open, 'I1', undefined, { type: 'baptism', sources }));
    const find = (from: typeof open) =>
      read(from, 'I1').events?.find(({ type }) => type === 'baptism');
    const eventId = find(cited)?.eventId ?? '';
    const [first, second] = find(cited)?.sources ?? [];
    const changed = apply(
      cited,
      planEvent(cited, 'I1', eventId, {
        sources: [
          { citation: first.citation, page: '14' },
          { citation: second.citation, title: '' },
        ],
      }),
    );
    expect(find(changed)?.sources).toMatchObject([{ title: 'Church book', page: '14' }]);
    expect(find(changed)?.sources).toHaveLength(1);
    const wrong = (source: object) => () => planEvent(cited, 'I1', eventId, { sources: [source] });
    expect(wrong({ citation: 99, page: '1' })).toThrow('citation 99');
    expect(wrong({ page: '1' })).toThrow('title');
  });

  it('shows the people around somebody, and removes the tie from either side', () => {
    const tied = after(planConnection(open, { personId: 'I4', relation: 'godparent' }, 'I5'));
    const [godparent] = read(tied, 'I4').others ?? [];
    const [godchild] = read(tied, 'I5').others ?? [];
    expect([godparent, godchild]).toMatchObject([{ id: 'I5' }, { id: 'I4' }]);
    expect(() => planDisconnection(tied, 'I4', 'I5')).toThrow('removeEntry');
    const removed = apply(tied, planEntryRemoval(tied, 'I5', godchild.tieId ?? ''));
    expect(read(removed, 'I4').others).toBeUndefined();
  });

  it('disconnects one child, or a parent from all the children', () => {
    const grown = after(
      planNewPerson(open, { personId: 'I2', relation: 'child' }, { givenName: 'Niels' }),
    );
    const nielsId = [...grown.tree.people.values()].find(({ name }) => name === 'Niels')!.id;
    const withoutAnna = apply(grown, planDisconnection(grown, 'I2', 'I4'));
    expect(read(withoutAnna, 'I4').father).toBeUndefined();
    expect(read(withoutAnna, nielsId).father).toMatchObject({ id: 'I2' });
    const withoutFather = apply(grown, planDisconnection(grown, 'I4', 'I2'));
    expect(read(withoutFather, nielsId).father).toBeUndefined();
    expect(read(withoutFather, 'I4').mother).toMatchObject({ id: 'I1' });
    expect(() => planDisconnection(open, 'I1', 'I5')).toThrow('is not a parent');
  });

  it('says what kind of parent one of them is', () => {
    const adopted = after(planParentKind(open, 'I4', 'I2', 'adopted'));
    expect(read(adopted, 'I4').father).toMatchObject({ id: 'I2', kind: 'adopted' });
    expect(read(adopted, 'I4').mother).not.toHaveProperty('kind');
    expect(() => planParentKind(open, 'I2', 'I4', 'step')).toThrow('not a parent');
  });

  it('merges two who are the same, but not relatives who cannot be', () => {
    const merged = after(planMerge(open, 'I2', 'I5'));
    expect(merged.tree.people.has('I5')).toBe(false);
    expect(read(merged, 'I2')).toMatchObject({ name: 'Peder Holm' });
    expect(() => planMerge(open, 'I1', 'I4')).toThrow('cannot be the same');
    expect(() => planMerge(open, 'I1', 'I1')).toThrow('cannot be the same');
  });

  it('corrects, merges and removes sources', () => {
    const cite = (title: string) =>
      planEvent(open, 'I1', undefined, { type: 'residence', sources: [{ title }] });
    const cited = [cite('Church book'), cite('Churchbook')].reduce(apply, open);
    const idOf = (title: string) =>
      searchSources(cited, title, 0).sources.find((source) => source.title === title)?.sourceId ??
      '';
    const joined = apply(cited, planSource(cited, idOf('Churchbook'), { title: 'Church book' }));
    expect(searchSources(joined, '', 0).sources).toMatchObject([
      { title: 'Church book', factCount: 2 },
    ]);
    expect(() => planSource(cited, 'I1', { title: 'No' })).toThrow('findSources');
    expect(() => planUnusedSources(cited, idOf('Churchbook'))).toThrow('in use');

    const spare = openTree(
      `${family}\n0 @S8@ SOUR\n1 TITL Letters\n0 @S9@ SOUR\n1 TITL Letters\n0 @S10@ SOUR\n1 TITL Diary`,
    );
    expect(searchSources(spare, '', 0).repeatedSources).toBe(1);
    const tidied = apply(spare, planRepeatedSources());
    expect(searchSources(tidied, '', 0).sources).toHaveLength(2);
    const single = apply(tidied, planUnusedSources(tidied, 'S10'));
    expect(searchSources(single, '', 0).sources).toMatchObject([{ title: 'Letters' }]);
    expect(
      searchSources(apply(single, planUnusedSources(single, undefined)), '', 0).sources,
    ).toEqual([]);
  });

  it('chooses who the tree starts from, and hides a next step', () => {
    const started = after(planStartPerson(open, 'I4'));
    expect(describeTree(started).startPerson).toMatchObject({ id: 'I4' });
    const [{ stepId }] = listNextSteps(started, 0).steps;
    const hidden = apply(started, planHiddenStep(started, stepId));
    expect(listNextSteps(hidden, 0).hiddenSteps).toBe(1);
    expect(listNextSteps(hidden, 0).steps.map((step) => step.stepId)).not.toContain(stepId);
    expect(() => planHiddenStep(hidden, stepId)).toThrow('getNextSteps');
    expect(listNextSteps(apply(hidden, planShownSteps()), 0).hiddenSteps).toBe(0);
  });
});

describe('what an agent can do with files', () => {
  const files = [
    '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 FAMS @F1@',
    '1 OBJE\n2 FILE photos/anna.jpg\n1 OBJE\n2 FILE photos/beach.jpg\n2 TITL The beach',
    '1 OBJE\n2 FILE documents/letter.pdf\n1 OBJE\n2 FILE https://archive.example/anna.jpg',
    '1 CENS\n2 SOUR @S1@\n3 PAGE Household 14, https://archive.example/census/14',
    '2 OBJE\n3 FILE photos/house.jpg',
    '0 @F1@ FAM\n1 WIFE @I1@\n1 NOTE They met at sea.\n1 OBJE\n2 FILE photos/wedding.jpg',
    '0 @S1@ SOUR\n1 TITL Census 1901',
  ].join('\n');
  const stored = new Set(['photos/anna.jpg', 'photos/beach.jpg', 'photos/wedding.jpg']);
  const tree = openTree(files, stored);
  const change = (from: typeof tree, plan: PlannedChange) =>
    openTree(writeGedcom(plan.change(from.records)), stored);
  const filesOf = (from: typeof tree) => read(from, 'I1').files ?? [];
  const idOf = (from: typeof tree, fileName: string) =>
    filesOf(from).find((file) => file.fileName === fileName)?.fileId ?? '';

  it('tells what there is, and what is missing', () => {
    expect(filesOf(tree)).toMatchObject([
      { kind: 'photo', fileName: 'anna.jpg', isMainPhoto: true },
      { kind: 'photo', fileName: 'beach.jpg', caption: 'The beach' },
      { kind: 'document', fileName: 'letter.pdf', isMissing: true },
      { kind: 'photo', address: 'https://archive.example/anna.jpg' },
      { fileName: 'house.jpg', isMissing: true },
      { fileName: 'wedding.jpg' },
    ]);
    expect(read(tree, 'I1').families).toMatchObject([{ notes: ['They met at sea.'] }]);
  });

  it('describes a photo and makes it the main one in a single change', () => {
    const facts = { caption: 'Anna, 1912', isMainPhoto: true };
    const changed = change(tree, planFile(tree, 'I1', idOf(tree, 'beach.jpg'), facts));
    expect(filesOf(changed)[0]).toMatchObject({
      fileName: 'beach.jpg',
      caption: 'Anna, 1912',
      isMainPhoto: true,
    });
  });

  it('removes a file, and refuses what does not belong to the person', () => {
    const changed = change(tree, planEntryRemoval(tree, 'I1', idOf(tree, 'letter.pdf')));
    expect(filesOf(changed).map(({ fileName }) => fileName)).not.toContain('letter.pdf');
    expect(() => planEntryRemoval(tree, 'I1', idOf(tree, 'house.jpg'))).toThrow('event');
    expect(() => planFile(tree, 'I1', idOf(tree, 'house.jpg'), { caption: 'A' })).toThrow('files');
    const wedding = idOf(tree, 'wedding.jpg');
    expect(() => planFile(tree, 'I1', wedding, { isMainPhoto: true })).toThrow('main photo');
    expect(() => planFile(tree, 'I1', wedding, {})).toThrow('caption');
    expect(() => planFile(tree, 'I1', 'file/I1-9-0/x', { caption: 'A' })).toThrow('getPerson');
  });

  it('finds the pages without a copy, and removes the copy again', () => {
    const [{ pageId, address }] = listPagesWithoutCopy(tree, 0).pages;
    expect(address).toBe('https://archive.example/census/14');
    const [{ eventId, sources: [source] = [] }] = read(tree, 'I1').events ?? [];
    const reference = findReference(tree, findPerson(tree, 'I1'), source.citation ?? 0, eventId);
    expect(findPage(tree, pageId ?? '')).toBe(reference);
    const copy = { file: 'documents/census.pdf', type: 'application/pdf', title: 'Household 14' };
    const kept = openTree(writeGedcom(addCopies(tree.records, reference, [copy])), stored);
    const [{ sources: [keptSource] = [] }] = read(kept, 'I1').events ?? [];
    expect(keptSource.copies).toMatchObject([{ kind: 'document', caption: 'Household 14' }]);
    expect(listPagesWithoutCopy(kept, 0).pages).toEqual([]);
    const copyId = keptSource.copies?.[0].fileId ?? '';
    expect(() => planFile(kept, 'I1', copyId, { caption: 'A' })).toThrow('copy of a source');
    const line = { page: 205, left: 10, top: 20, width: 30, height: 5 };
    const drawn = change(kept, planHighlights(kept, 'I1', copyId, [line]));
    const [{ sources: [drawnSource] = [] }] = read(drawn, 'I1').events ?? [];
    expect(drawnSource.copies).toMatchObject([{ highlights: [{ ...line, shape: 'box' }] }]);
    const cleared = change(drawn, planHighlights(drawn, 'I1', copyId, []));
    expect(writeGedcom(cleared.records)).toBe(writeGedcom(kept.records));
    const points = [10, 40].map((x) => ({ x, y: 12 }));
    const underlined = change(
      kept,
      planHighlights(kept, 'I1', copyId, [{ shape: 'underline', points }]),
    );
    const [{ sources: [lined] = [] }] = read(underlined, 'I1').events ?? [];
    expect(lined.copies).toMatchObject([{ highlights: [{ shape: 'underline', points }] }]);
    const stroke = { shape: 'highlighter', points, thickness: 2.5 } as const;
    const covered = change(kept, planHighlights(kept, 'I1', copyId, [stroke]));
    const [{ sources: [marked] = [] }] = read(covered, 'I1').events ?? [];
    expect(marked.copies).toMatchObject([{ highlights: [stroke] }]);
    expect(() => planHighlights(kept, 'I1', copyId, [{ ...stroke, thickness: undefined }])).toThrow(
      'thickness',
    );
    expect(() => planHighlights(kept, 'I1', copyId, [{ shape: 'arrow' }])).toThrow('points');
    expect(() => planHighlights(kept, 'I1', copyId, [{ left: 1, top: 1 }])).toThrow('width');
    const tooWide = { ...line, left: 90 };
    expect(() => planHighlights(kept, 'I1', copyId, [tooWide])).toThrow('percent');
    expect(() => planHighlights(kept, 'I1', idOf(tree, 'letter.pdf'), [line])).toThrow('copies');
    const removed = change(kept, planEntryRemoval(kept, 'I1', copyId));
    expect(writeGedcom(removed.records)).toBe(writeGedcom(tree.records));
  });
});
