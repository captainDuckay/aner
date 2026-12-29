import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { Search } from '../family-tree/models';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { saveSearch } from '../tree-editing/functions';
import { describeDay, findLatestSearches } from './functions';

const records = parseRecords(
  [
    '0 HEAD\n1 GEDC\n2 VERS 5.5.1',
    '0 @I1@ INDI\n1 NAME Jens /Holm/\n1 NOTE He was tall.',
    '0 @I2@ INDI\n1 NAME Ane /Friis/',
    '0 TRLR',
  ].join('\n'),
);

const searchesOf = (tree: GedcomRecords, id: string): readonly Search[] =>
  buildFamilyTree(tree).people.get(id)?.searches ?? [];

const nothingFound = {
  place: 'Church book for Vejle, births 1868',
  result: '',
  date: '3 May 2026',
};

describe('saveSearch', () => {
  it('keeps where someone looked as a note other programs can read', () => {
    const text = writeGedcom(saveSearch(records, 'I1', -1, nothingFound));
    expect(text).toContain(
      '1 NOTE Church book for Vejle, births 1868\n2 CONT Found nothing.\n2 _ANERSEARCH 3 MAY 2026',
    );
  });

  it('reads the search back, apart from the notes', () => {
    const saved = parseRecords(writeGedcom(saveSearch(records, 'I1', -1, nothingFound)));
    expect(searchesOf(saved, 'I1')).toMatchObject([
      { place: nothingFound.place, result: 'Found nothing.', date: { text: '3 May 2026' } },
    ]);
    expect(
      buildFamilyTree(saved)
        .people.get('I1')
        ?.notes.map(({ text }) => text),
    ).toEqual(['He was tall.']);
  });

  it('does not count a search as a source', () => {
    const census = { ...nothingFound, place: 'Folketælling 1880, https://example.org' };
    const saved = saveSearch(records, 'I2', -1, census);
    expect(buildFamilyTree(saved).people.get('I2')?.evidence).toBe('none');
  });

  it('changes a search, and keeps it as one when the date is taken away', () => {
    const saved = saveSearch(records, 'I2', -1, nothingFound);
    const [{ index }] = searchesOf(saved, 'I2');
    const changed = saveSearch(saved, 'I2', index, {
      place: 'Census 1880',
      result: 'A Jens of the right age.\nCheck the baptism.',
      date: '',
    });
    expect(searchesOf(changed, 'I2')).toEqual([
      {
        index,
        place: 'Census 1880',
        result: 'A Jens of the right age.\nCheck the baptism.',
        date: undefined,
      },
    ]);
  });
});

describe('findLatestSearches', () => {
  it('puts the newest first, whoever they are about', () => {
    const days = ['1 May 2026', '9 June 2026', '4 May 2026'];
    const saved = days.reduce(
      (current, date, position) =>
        saveSearch(current, position === 1 ? 'I2' : 'I1', -1, { ...nothingFound, date }),
      records,
    );
    const latest = findLatestSearches(buildFamilyTree(saved), 2);
    expect(latest.map(({ person, search }) => [person.id, search.date?.text])).toEqual([
      ['I2', '9 Jun 2026'],
      ['I1', '4 May 2026'],
    ]);
  });
});

describe('describeDay', () => {
  it('writes a day the way the date field reads it', () => {
    expect(describeDay(new Date(2026, 11, 29))).toBe('29 Dec 2026');
  });
});
