import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { filterSources, findUnusedSources, listSources } from './functions';

const records = parseRecords(`0 HEAD
0 @I1@ INDI
1 NAME Anna /Holm/
1 SOUR @S2@
1 BIRT
2 DATE 1850
2 SOUR @S1@
3 PAGE p. 12
1 FAMS @F1@
0 @I2@ INDI
1 NAME Jens /Holm/
1 BIRT
2 DATE 1848
2 SOUR A letter from Aunt Karen
1 FAMS @F1@
0 @F1@ FAM
1 HUSB @I2@
1 WIFE @I1@
1 MARR
2 DATE 1875
2 SOUR @S1@
3 PAGE p. 40
0 @S1@ SOUR
1 TITL Church book
1 AUTH Parish of Ribe
1 PUBL National Archives
0 @S2@ SOUR
1 TITL Census
0 @S3@ SOUR
1 TITL Old map
0 @N1@ NOTE From the attic
0 TRLR`);

const sources = listSources(records, buildFamilyTree(records));
const find = (title: string) => sources.find((source) => source.title === title);

describe('listSources', () => {
  it('shows what a source tells about each person, the most used first', () => {
    expect(sources.map(({ title }) => title)).toEqual([
      'Church book',
      'A letter from Aunt Karen',
      'Census',
      'Old map',
    ]);
    expect(find('Church book')).toMatchObject({
      id: 'S1',
      author: 'Parish of Ribe',
      publisher: 'National Archives',
      uses: [
        { person: { name: 'Jens Holm' }, facts: [{ label: 'Marriage', page: 'p. 40' }] },
        {
          person: { name: 'Anna Holm' },
          facts: [
            { label: 'Birth', page: 'p. 12' },
            { label: 'Marriage', page: 'p. 40' },
          ],
        },
      ],
    });
  });

  it('counts a wedding once, although it belongs to two people', () => {
    expect(find('Church book')?.factCount).toBe(2);
  });

  it('includes a source that is only written on the event', () => {
    expect(find('A letter from Aunt Karen')).toMatchObject({ id: undefined, factCount: 1 });
  });

  it('tells which sources nothing uses', () => {
    expect(find('Old map')).toMatchObject({ isUsed: false, factCount: 0 });
    expect(findUnusedSources(records).map(({ id }) => id)).toEqual(['S3']);
  });
});

describe('filterSources', () => {
  it('finds a source by any of its words', () => {
    expect(filterSources(sources, 'archives church').map(({ id }) => id)).toEqual(['S1']);
    expect(filterSources(sources, '')).toHaveLength(4);
  });
});
