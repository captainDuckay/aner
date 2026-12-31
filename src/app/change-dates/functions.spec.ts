import { describe, expect, it } from 'vite-plus/test';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { mergePeople } from '../person-merging/functions';
import { captionPhoto, preferPhoto } from '../photo-editing/functions';
import { joinRepeatedSources } from '../source-editing/functions';
import { emptyEvent, emptyPerson } from '../tree-editing/constants';
import {
  addRelative,
  dismissStep,
  linkRelative,
  readEventDraft,
  readPersonDraft,
  removeChildAt,
  saveEvent,
  saveNote,
  saveSearch,
  setStartPerson,
  updatePerson,
} from '../tree-editing/functions';
import { RecordChange } from '../tree-editing/types';
import { dateChanges } from './functions';

const now = new Date(2026, 11, 31);
const lines = [
  '0 HEAD',
  '0 @I1@ INDI',
  '1 NAME Karen /Holm/',
  '1 BIRT',
  '2 DATE 1845',
  '2 SOUR @S1@',
  '1 OCCU Weaver',
  '1 OBJE',
  '2 FILE a.jpg',
  '1 OBJE',
  '2 FILE b.jpg',
  '2 _PRIM Y',
  '1 CHAN',
  '2 DATE 3 JAN 2010',
  '3 TIME 10:00',
  '2 NOTE Kept',
  '0 @I2@ INDI',
  '1 NAME Karen /Holm/',
  '1 RESI',
  '2 DATE 1870',
  '1 BIRT',
  '2 DATE 1845',
  '0 @S1@ SOUR',
  '1 TITL Church book',
  '0 @S2@ SOUR',
  '1 TITL Church book',
  '0 TRLR',
];

const change = (edit: RecordChange, day = now, before = parseRecords(lines.join('\n'))) =>
  dateChanges(before, edit(before), day);

const news = (edit: RecordChange, day = now, before = parseRecords(lines.join('\n'))) => {
  const known = new Set(writeGedcom(before).split('\n'));
  return writeGedcom(change(edit, day, before))
    .split('\n')
    .filter((line) => !known.has(line));
};

const birth = { ...emptyEvent, tag: 'BIRT', date: '1845' };

describe('dateChanges', () => {
  it('puts the day on something new, and on the record', () => {
    expect(
      news((records) => saveEvent(records, 'I1', undefined, { ...emptyEvent, place: 'Varde' })),
    ).toEqual(['2 DATE 31 DEC 2026', '2 PLAC Varde', '2 _ANERADDED 31 DEC 2026']);
  });

  it('says that something was corrected when it said something else before', () => {
    expect(
      news((records) =>
        updatePerson(records, 'I1', { ...readPersonDraft(records[1]), birthDate: '1846' }),
      ),
    ).toEqual(['2 DATE 1846', '2 _ANERCORRECTED 31 DEC 2026', '2 DATE 31 DEC 2026']);
  });

  it('says that something was added when all of what was known is still there', () => {
    expect(
      news((records) =>
        updatePerson(records, 'I1', { ...readPersonDraft(records[1]), birthPlace: 'Varde' }),
      ),
    ).toEqual(['2 PLAC Varde', '2 _ANERADDED 31 DEC 2026', '2 DATE 31 DEC 2026']);
  });

  it('dates a source on its own, and not the event it is about', () => {
    expect(
      news((records) =>
        saveEvent(records, 'I1', 1, {
          ...(readEventDraft(records, 'I1', 1) ?? birth),
          references: [
            { index: 1, title: 'Church book', page: '' },
            { index: -1, title: 'Census', page: '' },
          ],
        }),
      ),
    ).toEqual([
      '2 SOUR @S3@',
      '3 _ANERADDED 31 DEC 2026',
      '2 DATE 31 DEC 2026',
      '0 @S3@ SOUR',
      '1 TITL Census',
      '2 DATE 31 DEC 2026',
    ]);
  });

  it('dates a new person once, and not the relatives they were added to', () => {
    const added = news((records) =>
      addRelative(
        records,
        { personId: 'I1', relation: 'father', familyId: undefined },
        { ...emptyPerson, givenName: 'Peder', birthDate: '1810' },
      ),
    );
    expect(added.filter((line) => line.includes('_ANER'))).toEqual(['1 _ANERADDED 31 DEC 2026']);
  });

  it('dates the ties between two people who were there already', () => {
    const tied = news((records) =>
      linkRelative(records, { personId: 'I1', relation: 'child', familyId: undefined }, 'I2'),
    );
    expect(tied.filter((line) => line.includes('_ANER'))).toHaveLength(2);
  });

  it('still calls it added when it is corrected on the same day, but not later', () => {
    const add: RecordChange = (records) => saveNote(records, 'I1', -1, 'She wove');
    const correct: RecordChange = (records) => saveNote(records, 'I1', 6, 'She wove linen');
    const added = change(add);
    expect(writeGedcom(change(correct, now, added))).toContain('2 _ANERADDED 31 DEC 2026');
    const later = writeGedcom(change(correct, new Date(2027, 0, 2), added));
    expect(later).toContain('2 _ANERCORRECTED 2 JAN 2027');
    expect(later).not.toContain('_ANERADDED');
  });

  it('calls a caption or a page a correction of the photo or the source', () => {
    expect(
      writeGedcom(change((records) => captionPhoto(records, 'I1', 3, 'Karen at the loom'))),
    ).toContain('2 TITL Karen at the loom\n2 _ANERCORRECTED 31 DEC 2026');
  });

  it('keeps what other programs wrote about the last change', () => {
    const written = writeGedcom(change((records) => saveNote(records, 'I1', -1, 'She wove')));
    expect(written).toContain('1 CHAN\n2 DATE 31 DEC 2026\n2 NOTE Kept');
    expect(written).not.toContain('3 TIME');
  });

  it('tells nothing about what was removed but the day', () => {
    expect(news((records) => removeChildAt(records, 'I1', 2))).toEqual(['2 DATE 31 DEC 2026']);
  });

  it('leaves out the notes about where someone has looked', () => {
    const searched = news((records) =>
      saveSearch(records, 'I1', -1, { place: 'Census', result: '', date: '' }),
    );
    expect(searched.join()).not.toMatch(/_ANERADDED|_ANERCORRECTED/);
  });

  it.each<[string, RecordChange]>([
    ['who the tree starts from', (records) => setStartPerson(records, 'I2')],
    ['a hidden step', (records) => dismissStep(records, 'I1', 'step')],
    ['the photo that is shown first', (records) => preferPhoto(records, 'I1', 3)],
    ['another order of the photos', (records) => preferPhoto(records, 'I1', 4)],
  ])('has no news about %s', (_, edit) => {
    expect(news(edit).join()).not.toMatch(/_ANERADDED|_ANERCORRECTED|31 DEC 2026/);
  });

  it('gives back the same records when there is nothing to date', () => {
    const before = parseRecords(lines.join('\n'));
    const after = setStartPerson(before, 'I2');
    expect(dateChanges(before, after, now)).toBe(after);
  });

  it('has no news when copies of a source become one', () => {
    const before = parseRecords(lines.join('\n').replace('SOUR @S1@', 'SOUR @S2@'));
    expect(news(joinRepeatedSources, now, before)).toEqual(['2 SOUR @S1@', '2 DATE 31 DEC 2026']);
  });

  it('does not call a fact new because two people became one', () => {
    const before = parseRecords(
      lines
        .join('\n')
        .replace('1 RESI', '1 CHR\n2 PLAC Varde\n1 RESI')
        .replace('2 DATE 1845\n0 @S1@', '2 DATE 3 MAR 1845\n2 PLAC Varde\n0 @S1@'),
    );
    const merged = writeGedcom(change((records) => mergePeople(records, 'I1', 'I2'), now, before));
    expect(merged).toContain('2 DATE 3 MAR 1845');
    expect(merged).toContain('1 RESI');
    expect(merged).not.toContain('_ANER');
  });

  it('gives what comes from another tree a new day', () => {
    const theirs = parseRecords(
      '0 @I9@ INDI\n1 NAME Ole\n1 BIRT\n2 DATE 1800\n2 _ANERADDED 1 MAY 2020\n1 _ANERADDED 1 MAY 2020',
    );
    const written = writeGedcom(change((records) => [...records, ...theirs]));
    expect(written).not.toContain('1 MAY 2020');
    expect(written).toContain('1 _ANERADDED 31 DEC 2026');
  });

  it('does not keep an event alive when everything it said is gone', () => {
    const born = change((records) =>
      updatePerson(records, 'I2', { ...readPersonDraft(records[2]), birthPlace: 'Varde' }),
    );
    const cleared = change(
      (records) =>
        updatePerson(records, 'I2', {
          ...readPersonDraft(records[2]),
          birthDate: '',
          birthPlace: '',
        }),
      now,
      born,
    );
    expect(cleared[2].children.map(({ tag }) => tag)).not.toContain('BIRT');
  });
});
