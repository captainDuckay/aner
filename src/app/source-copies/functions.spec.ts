import { describe, expect, it } from 'vite-plus/test';
import { dateChanges } from '../change-dates/functions';
import { buildFamilyTree } from '../family-tree/functions';
import { Reference } from '../family-tree/models';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { emptyEvent, newReferenceIndex } from '../tree-editing/constants';
import { readEventDraft, saveEvent } from '../tree-editing/functions';
import { upgradeToVersion7 } from '../gedcom-upgrade/functions';
import { addCopies, listCopies, listUnkept, removeCopy, takeKnownCopies } from './functions';

const census = 'Household 14, https://archive.example/census/14';
const older = parseRecords(
  [
    '0 HEAD',
    '1 GEDC',
    '2 VERS 5.5.1',
    '0 @I1@ INDI',
    '1 NAME Anna /Holm/',
    '1 CENS',
    '2 SOUR @S1@',
    `3 PAGE ${census}`,
    '1 BIRT',
    '2 SOUR @S2@',
    '3 PAGE Birth certificate',
    '1 FAMS @F1@',
    '0 @I2@ INDI',
    '1 NAME Jens /Holm/',
    '1 SOUR @S1@',
    `2 PAGE ${census}`,
    '1 BIRT',
    '2 SOUR @S2@',
    '3 PAGE Birth certificate',
    '1 FAMS @F1@',
    '0 @F1@ FAM',
    '1 HUSB @I2@',
    '1 WIFE @I1@',
    '1 MARR',
    '2 SOUR @S1@',
    '3 PAGE Wedding',
    '3 WWW https://archive.example/wedding',
    '1 SOUR A family site',
    '2 PAGE https://trees.example/holm',
    '2 DATA',
    '3 TEXT Smart Match',
    '0 @S1@ SOUR',
    '1 TITL Archive',
    '0 @S2@ SOUR',
    '1 TITL Civil registration',
    '0 TRLR',
  ].join('\n'),
);
const newer = upgradeToVersion7(older);

const treeOf = (records: GedcomRecords) => buildFamilyTree(records);
const eventOf = (records: GedcomRecords, id: string, tag: string) =>
  treeOf(records)
    .people.get(id)
    ?.events.find((event) => event.tag === tag);
const referenceOf = (records: GedcomRecords, id: string, tag: string): Reference => {
  const reference = eventOf(records, id, tag)?.references[0];
  if (!reference) throw new Error(`${id} has no source for ${tag}`);
  return reference;
};
const filesOf = ({ copies }: Reference) => copies.map(({ file }) => file);
const page = { file: 'documents/census-14.pdf', type: 'application/pdf', title: 'Census 14' };

describe.each([
  ['5.5.1', older],
  ['7.0', newer],
])('a copy in version %s', (_, start) => {
  const kept = addCopies(start, referenceOf(start, 'I1', 'CENS'), [page]);

  it('is there for everyone with the same page on the web', () => {
    expect(referenceOf(kept, 'I1', 'CENS').copies).toMatchObject([
      { file: page.file, title: 'Census 14' },
    ]);
    expect(treeOf(kept).people.get('I2')?.references.map(filesOf)).toEqual([[page.file]]);
    expect(filesOf(referenceOf(kept, 'I1', 'MARR'))).toEqual([]);
  });

  it('is only for one person when the reference is not a page on the web', () => {
    const certificate = addCopies(start, referenceOf(start, 'I1', 'BIRT'), [page]);
    expect(filesOf(referenceOf(certificate, 'I1', 'BIRT'))).toEqual([page.file]);
    expect(filesOf(referenceOf(certificate, 'I2', 'BIRT'))).toEqual([]);
    expect(takeKnownCopies(certificate, 'I2')).toEqual(certificate);
  });

  it('is gone for all of them when it is removed, and leaves nothing behind', () => {
    const [{ position = -1 }] = referenceOf(kept, 'I1', 'CENS').copies;
    const removed = removeCopy(kept, referenceOf(kept, 'I1', 'CENS'), position);
    expect(writeGedcom(removed)).toBe(writeGedcom(start));
  });

  it('comes along when somebody else gets the same reference', () => {
    const draft = {
      ...emptyEvent,
      tag: 'CENS',
      references: [{ index: newReferenceIndex, title: 'Archive', page: census }],
    };
    const saved = takeKnownCopies(saveEvent(kept, 'I2', undefined, draft), 'I2');
    expect(filesOf(referenceOf(saved, 'I2', 'CENS'))).toEqual([page.file]);
    expect(listCopies(treeOf(saved))).toHaveLength(3);
  });

  it('stays when the source gets another name', () => {
    const { ownerId, index = 0 } = eventOf(kept, 'I1', 'CENS') ?? { ownerId: '' };
    const draft = readEventDraft(kept, ownerId, index) ?? emptyEvent;
    const references = draft.references.map((reference) => ({
      ...reference,
      title: 'Census 1901',
    }));
    const renamed = saveEvent(kept, ownerId, index, { ...draft, references });
    expect(referenceOf(renamed, 'I1', 'CENS')).toMatchObject({
      title: 'Census 1901',
      copies: [{ file: page.file }],
    });
  });

  it('remembers the day, and the source is not called corrected', () => {
    const dated = dateChanges(start, kept, new Date(2026, 11, 31));
    expect(referenceOf(dated, 'I1', 'CENS').copies[0].addedOn?.text).toBe('31 Dec 2026');
    expect(writeGedcom(dated)).not.toContain('_ANERCORRECTED');
  });
});

describe('a copy in a file from elsewhere', () => {
  it('is gone for all of them when each has a record of its own for the file', () => {
    const upgraded = upgradeToVersion7(addCopies(older, referenceOf(older, 'I1', 'CENS'), [page]));
    const [{ position = -1 }] = referenceOf(upgraded, 'I1', 'CENS').copies;
    const removed = removeCopy(upgraded, referenceOf(upgraded, 'I1', 'CENS'), position);
    expect(writeGedcom(removed)).toBe(writeGedcom(newer));
  });

  it('comes along when the source has a file of its own', () => {
    const start = parseRecords(
      writeGedcom(older).replace('1 TITL Archive', '1 TITL Archive\n1 OBJE\n2 FILE archive.pdf'),
    );
    const [first] = addCopies(start, { ownerId: 'I1', path: [1, 0] }, [page]).filter(
      ({ id }) => id === 'I1',
    );
    const kept = start.map((record) => (record.id === 'I1' ? first : record));
    const taken = treeOf(takeKnownCopies(kept, 'I2')).people.get('I2')?.references.map(filesOf);
    expect(taken).toEqual([[page.file, 'archive.pdf']]);
  });
});

describe('listUnkept', () => {
  it('has each page on the web once, and nothing that is kept or only another family tree', () => {
    const describeUnkept = (records: GedcomRecords) =>
      listUnkept(treeOf(records)).map(({ url, people }) => [url, people.map(({ name }) => name)]);
    const wedding = ['https://archive.example/wedding', ['Jens Holm', 'Anna Holm']];
    expect(describeUnkept(older)).toEqual([
      ['https://archive.example/census/14', ['Anna Holm', 'Jens Holm']],
      wedding,
    ]);
    const kept = addCopies(older, referenceOf(older, 'I1', 'CENS'), [page]);
    expect(describeUnkept(kept)).toEqual([wedding]);
  });

  it('counts a file on the source itself, which cannot be removed from the reference', () => {
    const records = parseRecords(
      writeGedcom(older).replace('1 TITL Archive', '1 TITL Archive\n1 OBJE\n2 FILE archive.pdf'),
    );
    expect(referenceOf(records, 'I1', 'CENS').copies).toMatchObject([
      { file: 'archive.pdf', position: undefined },
    ]);
    expect(listUnkept(treeOf(records))).toEqual([]);
  });
});
