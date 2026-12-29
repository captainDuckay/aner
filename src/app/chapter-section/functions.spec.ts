import { describe, expect, it } from 'vite-plus/test';
import english from '../../translations/history/en.json';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { Chapter } from '../life-chapters/models';
import { listMoments } from '../life-story/functions';
import { eventsBetween } from '../world-events/functions';
import { listEntries } from './functions';

const tree = buildFamilyTree(
  parseRecords(
    [
      '0 HEAD',
      '0 @I1@ INDI\n1 NAME Anna /Linden/\n1 SEX F\n1 BIRT\n2 DATE 4 JUN 1916\n2 PLAC Ribe\n1 OCCU Nurse\n2 DATE 1940\n1 FAMS @F1@',
      '0 @I2@ INDI\n1 NAME Ole /Berg/\n1 SEX M\n1 DEAT\n2 DATE 1950\n1 FAMS @F1@',
      '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I1@\n1 MARR\n2 DATE 12 MAY 1945\n2 PLAC Varde',
      '0 TRLR',
    ].join('\n'),
  ),
);
const [anna] = tree.people.values();
const chapter: Chapter = {
  key: 'ribe',
  place: {
    key: 'ribe',
    name: 'Ribe',
    point: undefined,
    country: 'DK',
    isRegion: false,
    moments: [],
    personIds: new Set(),
    line: undefined,
    era: 'common',
    firstYear: 1916,
    lastYear: 1950,
  },
  isReturn: false,
  span: { from: 1916, to: 1950 },
  gap: undefined,
  moments: listMoments(tree, anna),
  events: eventsBetween(1916, 1950, 'DK'),
  facts: undefined,
};
const entries = listEntries(tree, anna, chapter, english);
const entryCalled = (title: string) => entries.find((entry) => entry.title === title);

describe('listEntries', () => {
  it('mixes the life, the family and the world, and begins with the birth', () => {
    expect(entries[0]).toMatchObject({ kind: 'own', title: 'Birth', when: '4 Jun 1916' });
    expect(entries.map(({ sortValue }) => sortValue)).toEqual(
      entries.map(({ sortValue }) => sortValue).sort((first, second) => first - second),
    );
    expect(new Set(entries.map(({ kind }) => kind))).toEqual(new Set(['own', 'family', 'world']));
  });

  it('says how old somebody was, but not in what began before they were born', () => {
    const occupation = entries.find(({ key }) => key === 'dkOccupation');
    expect(occupation).toMatchObject({ when: '1940–1945', age: 'about 24' });
    expect(entries.find(({ key }) => key === 'dkNeutral')?.age).toBe('');
  });

  it('names the partner, and the place when it was somewhere else', () => {
    expect(entryCalled('Marriage')).toMatchObject({
      detail: 'Varde',
      person: { name: 'Ole Berg' },
    });
    expect(entryCalled('Occupation')?.detail).toBe('Nurse');
  });

  it('shows the life while the events are still on their way', () => {
    expect(listEntries(tree, anna, chapter, undefined).every(({ kind }) => kind !== 'world')).toBe(
      true,
    );
  });
});
