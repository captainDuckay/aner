import { describe, expect, it } from 'vite-plus/test';
import {
  buildFamilyTree,
  parentKindsOf,
  parentLinkOf,
  parentsOf,
  partnershipsOf,
  siblingsOf,
} from '../family-tree/functions';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { emptyEvent, emptyPerson, newReferenceIndex, newNoteIndex } from './constants';
import {
  addRelative,
  canBeRelative,
  createTree,
  findRecord,
  giveMissingIds,
  keepStartPerson,
  linkRelative,
  readEventDraft,
  readPersonDraft,
  readStartPersonId,
  removePerson,
  saveEvent,
  saveNote,
  setParentKinds,
  setParentLink,
  stampHeader,
  unlinkRelative,
  updatePerson,
  withoutTags,
} from './functions';
import { Relation } from './types';

const named = (givenName: string) => ({ ...emptyPerson, givenName });

const link = (personId: string, relation: Relation, familyId?: string) => ({
  personId,
  relation,
  familyId,
});

const personIn = (records: GedcomRecords, id: string) => {
  const person = buildFamilyTree(records).people.get(id);
  if (!person) throw new Error(`No person ${id}`);
  return person;
};

const start = createTree({ givenName: 'Anna', surname: 'Holm', sex: 'female' }, new Date());

const asVersion7 = (records: GedcomRecords): GedcomRecords =>
  parseRecords(writeGedcom(records).replace('VERS 5.5.1', 'VERS 7.0'));

describe('createTree', () => {
  it('makes a file that starts with one person', () => {
    expect(readStartPersonId(start)).toBe('I1');
    expect(personIn(start, 'I1')).toMatchObject({ name: 'Anna Holm', surname: 'Holm' });
    expect(writeGedcom(start)).toMatch(/^0 HEAD\n[^]*\n0 TRLR\n$/);
  });
});

describe('addRelative', () => {
  it('puts both parents and a sibling in one family', () => {
    const steps: readonly Relation[] = ['mother', 'father', 'sibling'];
    const records = steps.reduce(
      (current, relation) => addRelative(current, link('I1', relation), named(relation)),
      start,
    );
    const tree = buildFamilyTree(records);
    const anna = personIn(records, 'I1');
    expect(parentsOf(tree, anna)).toMatchObject({
      father: { name: 'father' },
      mother: { name: 'mother' },
    });
    expect(siblingsOf(tree, anna).map(({ name }) => name)).toEqual(['sibling']);
    expect(tree.families.size).toBe(1);
  });

  it('keeps children of two partners apart, and can add a missing partner later', () => {
    const withChild = addRelative(start, link('I1', 'child'), named('Bo'));
    const withFather = addRelative(withChild, link('I1', 'partner', 'F1'), named('Carl'));
    const withSecond = addRelative(withFather, link('I1', 'partner'), named('Dan'));
    const records = addRelative(withSecond, link('I1', 'child', 'F2'), named('Eva'));
    const partnerships = partnershipsOf(buildFamilyTree(records), personIn(records, 'I1'));
    expect(
      partnerships.map(({ partner, children }) => [
        partner?.name,
        children.map(({ name }) => name),
      ]),
    ).toEqual([
      ['Carl', ['Bo']],
      ['Dan', ['Eva']],
    ]);
  });

  it('links someone who is already in the tree, but never as their own ancestor', () => {
    const withMother = addRelative(start, link('I1', 'mother'), named('Mother'));
    const withLoose = addRelative(withMother, link('I2', 'partner'), named('Loose'));
    const tree = buildFamilyTree(withLoose);
    const people = [...tree.people.values()];
    const possible = (id: string, relation: Relation) =>
      people.filter(canBeRelative(tree, personIn(withLoose, id), relation)).map(({ name }) => name);
    expect(possible('I2', 'father')).toEqual(['Loose'].filter(() => false));
    expect(possible('I1', 'child')).toEqual(['Loose']);
    const linked = linkRelative(withLoose, link('I1', 'child'), 'I3');
    expect(personIn(linked, 'I3').parentFamilyIds).toHaveLength(1);
  });
});

describe('updatePerson', () => {
  const file = parseRecords(
    [
      '0 @I1@ INDI',
      '1 NAME Jens /Holm/ jr.',
      '2 GIVN Jens',
      '2 SURN Holm',
      '2 _MARNM Lund',
      '1 SEX M',
      '1 BIRT',
      '2 _UID 77',
      '2 DATE ABT 1820',
      '2 PLAC , <b>Ribe</b>,Denmark',
      '2 SOUR @S1@',
      '1 _OWN keep me',
    ].join('\n'),
  );

  it('changes nothing when the form is saved as it was', () => {
    const draft = readPersonDraft(file[0]);
    expect(updatePerson(file, 'I1', draft)).toEqual(file);
  });

  it('changes only what was edited and keeps everything else in the file', () => {
    const draft = { ...readPersonDraft(file[0]), surname: 'Lund', birthDate: '3 may 1821' };
    const written = writeGedcom(updatePerson(file, 'I1', draft));
    expect(written).toBe(
      writeGedcom(file)
        .replace('Jens /Holm/ jr.', 'Jens /Lund/ jr.')
        .replace('SURN Holm', 'SURN Lund')
        .replace('ABT 1820', '3 MAY 1821'),
    );
  });

  it('records a death without a date, and can take it back', () => {
    const draft = readPersonDraft(file[0]);
    const dead = updatePerson(file, 'I1', { ...draft, isDeceased: true });
    expect(writeGedcom(dead)).toContain('\n1 DEAT Y\n');
    expect(updatePerson(dead, 'I1', draft)).toEqual(file);
  });
});

describe('saveEvent', () => {
  const event = {
    ...emptyEvent,
    tag: 'CENS',
    date: '1845',
    place: 'Ribe',
    note: 'Aged 12',
    references: [{ index: newReferenceIndex, title: 'Census 1845', page: 'Page 4' }],
  };
  const position = (records: GedcomRecords) =>
    findRecord(records, 'I1')?.children.findIndex(({ tag }) => tag === 'CENS') ?? -1;
  const saved = saveEvent(start, 'I1', undefined, event);

  it('stores the source once and reads the same event back', () => {
    const twice = saveEvent(saved, 'I1', undefined, { ...event, date: '1850' });
    expect(twice.filter(({ tag }) => tag === 'SOUR')).toHaveLength(1);
    expect(personIn(twice, 'I1').evidence).toBe('cited');
    expect(readEventDraft(saved, 'I1', position(saved))).toMatchObject({
      date: '1845',
      place: 'Ribe',
      note: 'Aged 12',
      references: [{ title: 'Census 1845', page: 'Page 4' }],
    });
  });

  it('changes nothing when the form is saved as it was', () => {
    const index = position(saved);
    const draft = readEventDraft(saved, 'I1', index);
    expect(draft && saveEvent(saved, 'I1', index, draft)).toEqual(saved);
  });

  it('replaces a date told in words, the way version 7 keeps it', () => {
    const told = asVersion7(saveEvent(start, 'I1', undefined, { ...event, date: 'at harvest' }));
    expect(writeGedcom(told)).toContain('2 DATE\n3 PHRASE at harvest\n');
    const index = position(told);
    const draft = readEventDraft(told, 'I1', index);
    expect(draft?.date).toBe('at harvest');
    const dated = writeGedcom(saveEvent(told, 'I1', index, { ...event, ...draft, date: '44 BC' }));
    expect(dated).toContain('2 DATE 44 BCE\n');
    expect(dated).not.toContain('PHRASE');
  });

  it('removes a source and a note that were cleared', () => {
    const index = position(saved);
    const cleared = saveEvent(saved, 'I1', index, { ...event, note: '', references: [] });
    expect(personIn(cleared, 'I1').events[0]).toMatchObject({ notes: [], references: [] });
  });
});

describe('saving an event with a source that has no name', () => {
  const file = parseRecords(
    [
      '0 @I1@ INDI',
      '1 NAME Jens /Holm/',
      '1 CENS',
      '2 DATE 1881',
      '2 SOUR',
      '3 PAGE Archive: The National Archives; Record set: 1881 Census; Folio: 12',
      '3 REF https://www.findmypast.co.uk/transcript?id=1',
      '0 TRLR',
    ].join('\n'),
  );
  const draft = readEventDraft(file, 'I1', 1) ?? emptyEvent;

  it('calls it what its reference says, and keeps it as it was', () => {
    expect(draft.references).toMatchObject([{ title: '1881 Census' }]);
    expect(writeGedcom(saveEvent(file, 'I1', 1, { ...draft, date: '1882' }))).toBe(
      writeGedcom(file).replace('DATE 1881', 'DATE 1882'),
    );
  });

  it('keeps its link and reference when it gets a name', () => {
    const [reference] = draft.references;
    const renamed = { ...draft, references: [{ ...reference, title: 'England census 1881' }] };
    expect(personIn(saveEvent(file, 'I1', 1, renamed), 'I1').events[0].references).toMatchObject([
      {
        title: 'England census 1881',
        page: reference.page,
        link: 'https://www.findmypast.co.uk/transcript?id=1',
      },
    ]);
  });
});

describe('people beside the family', () => {
  it('writes a godparent the way each version of the format does', () => {
    const older = addRelative(start, link('I1', 'associate'), named('Karen'));
    expect(writeGedcom(older)).toContain('1 ASSO @I2@\n2 RELA Godparent\n');
    const newer = addRelative(asVersion7(start), link('I1', 'associate'), named('Karen'));
    expect(writeGedcom(newer)).toContain('1 ASSO @I2@\n2 ROLE GODP\n');
    expect(buildFamilyTree(newer).families.size).toBe(0);
    expect(personIn(removePerson(newer, 'I2'), 'I1').associates).toEqual([]);
  });
});

describe('setParentKinds', () => {
  const family = addRelative(
    addRelative(start, link('I1', 'mother'), named('Mother')),
    link('I1', 'father', 'F1'),
    named('Father'),
  );
  const target = { familyId: 'F1', childId: 'I1' };

  it('writes it for each parent, and for both when they are alike', () => {
    const adopted = setParentKinds(family, target, { father: 'adopted', mother: 'adopted' });
    expect(parentKindsOf(personIn(adopted, 'I1'))).toEqual({
      father: 'adopted',
      mother: 'adopted',
    });
    expect(writeGedcom(adopted)).toContain('1 FAMC @F1@\n2 PEDI adopted\n');
    const newer = setParentKinds(asVersion7(family), target, {
      father: 'foster',
      mother: 'foster',
    });
    expect(writeGedcom(newer)).toContain('2 PEDI FOSTER\n');
    const mixed = setParentKinds(adopted, target, { father: 'step', mother: 'birth' });
    expect(parentKindsOf(personIn(mixed, 'I1'))).toEqual({ father: 'step', mother: 'birth' });
    expect(writeGedcom(mixed)).not.toContain('PEDI');
  });
});

describe('setParentLink', () => {
  const family = addRelative(start, link('I1', 'father'), named('Father'));
  const target = { familyId: 'F1', childId: 'I1' };

  it('writes the doubt and the reason under the link of the child', () => {
    const doubted = setParentLink(family, target, { doubt: 'uncertain', note: 'A guess' });
    expect(writeGedcom(doubted)).toContain('1 FAMC @F1@\n2 STAT challenged\n2 NOTE A guess\n');
    expect(
      writeGedcom(setParentLink(asVersion7(family), target, { doubt: 'disproved' })),
    ).toContain('1 FAMC @F1@\n2 STAT DISPROVEN\n');
  });

  it('keeps the reason when only the answer changes, and the other way round', () => {
    const doubted = setParentLink(family, target, { doubt: 'uncertain', note: 'A guess' });
    const explained = setParentLink(doubted, target, { note: 'Baptism, no. 4' });
    expect(parentLinkOf(personIn(explained, 'I1'))).toEqual({
      doubt: 'uncertain',
      note: 'Baptism, no. 4',
    });
    const sure = setParentLink(explained, target, { doubt: undefined });
    expect(writeGedcom(sure)).not.toContain('STAT');
    expect(parentLinkOf(personIn(sure, 'I1')).note).toBe('Baptism, no. 4');
    expect(setParentLink(sure, target, { note: '' })).toEqual(family);
  });

  it('brings disproved parents back, also when the family did not list the child', () => {
    const disproved = setParentLink(family, target, { doubt: 'disproved' });
    expect(personIn(disproved, 'I1').parentFamilyIds).toEqual([]);
    const unlisted = disproved.map((record) =>
      record.id === 'F1' ? withoutTags(record, ['CHIL']) : record,
    );
    for (const records of [disproved, unlisted]) {
      const back = setParentLink(records, target, { doubt: undefined });
      expect(personIn(back, 'I1').parentFamilyIds).toEqual(['F1']);
    }
  });

  it('gives somebody with disproved parents a new family for the real ones', () => {
    const disproved = setParentLink(family, target, { doubt: 'disproved' });
    for (const relation of ['mother', 'sibling'] as const) {
      const tree = buildFamilyTree(addRelative(disproved, link('I1', relation), named('New')));
      const anna = tree.people.get('I1')!;
      expect(anna.disprovedFamilyIds).toEqual(['F1']);
      expect(tree.families.get('F1')).toMatchObject({ motherId: undefined, childIds: [] });
      const { mother } = parentsOf(tree, anna);
      const found = relation === 'mother' ? [mother] : siblingsOf(tree, anna);
      expect(found.map((relative) => relative?.id)).toEqual(['I3']);
    }
  });

  it('does not offer disproved parents as new ones', () => {
    const tree = buildFamilyTree(setParentLink(family, target, { doubt: 'disproved' }));
    const [anna, father] = ['I1', 'I2'].map((id) => tree.people.get(id)!);
    expect(canBeRelative(tree, anna, 'father')(father)).toBe(false);
    expect(canBeRelative(tree, father, 'child')(anna)).toBe(false);
  });
});

describe('removing', () => {
  const withMother = addRelative(start, link('I1', 'mother'), named('Mother'));
  const family = addRelative(withMother, link('I1', 'sibling', 'F1'), named('Bo'));

  it('leaves no trace of a removed person', () => {
    expect(writeGedcom(removePerson(family, 'I3'))).toBe(writeGedcom(withMother));
    expect(writeGedcom(removePerson(withMother, 'I2'))).toBe(writeGedcom(start));
  });

  it('keeps the people when only the connection is wrong', () => {
    const records = unlinkRelative(family, 'F1', 'I3');
    expect(personIn(records, 'I3').parentFamilyIds).toEqual([]);
    expect(personIn(records, 'I1').parentFamilyIds).toEqual(['F1']);
  });

  it('adds, changes and removes a note', () => {
    const noted = saveNote(start, 'I1', newNoteIndex, 'Kept bees');
    const index = personIn(noted, 'I1').notes[0].index;
    expect(personIn(saveNote(noted, 'I1', index, 'Kept hens'), 'I1').notes[0].text).toBe(
      'Kept hens',
    );
    expect(saveNote(noted, 'I1', index, ' ')).toEqual(start);
  });
});

describe('keepStartPerson', () => {
  const withoutStart = start.map((record) =>
    record.tag === 'HEAD'
      ? { ...record, children: record.children.filter(({ tag }) => tag !== '_ROOT') }
      : record,
  );

  it('carries the choice over to a newer version of the file', () => {
    expect(readStartPersonId(keepStartPerson(withoutStart, start))).toBe(readStartPersonId(start));
  });

  it('forgets the choice when the person is no longer in the file', () => {
    const others = withoutStart.filter(({ tag }) => tag !== 'INDI');
    expect(keepStartPerson(others, start)).toBe(others);
  });
});

describe('giveMissingIds', () => {
  it('tells people without an id apart, and leaves the others alone', () => {
    const records = parseRecords(
      '0 HEAD\n0 @I4@ INDI\n0 INDI\n1 NAME Anna\n0 INDI\n1 NAME Bo\n0 FAM\n0 TRLR',
    );
    expect(writeGedcom(giveMissingIds(records))).toMatch(
      /^0 HEAD\r?\n0 @I4@ INDI\r?\n0 @I5@ INDI\r?\n1 NAME Anna\r?\n0 @I6@ INDI\r?\n1 NAME Bo\r?\n0 @F1@ FAM\r?\n0 TRLR/,
    );
  });
});

describe('stampHeader', () => {
  it('leaves no old time beside the new date', () => {
    const records = parseRecords('0 HEAD\n1 DATE 1 JAN 2001\n2 TIME 10:00\n1 SOUR X\n0 TRLR');
    const stamped = writeGedcom(stampHeader(records, new Date(2026, 11, 29)));
    expect(stamped).toContain('1 DATE 29 DEC 2026');
    expect(stamped).not.toContain('TIME');
  });
});
