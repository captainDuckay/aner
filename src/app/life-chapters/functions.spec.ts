import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { createPlaceFinder } from '../gazetteer/functions';
import { Gazetteer } from '../gazetteer/models';
import { parseRecords } from '../gedcom/functions';
import { historyFolder } from '../place-history/constants';
import { createHistoryFinder } from '../place-history/functions';
import { PlaceHistory } from '../place-history/models';
import { mapFolder } from '../world-map/constants';
import { describeSpan, listChapters } from './functions';
import { Chapter } from './models';

const read = <T>(file: string): T => JSON.parse(readFileSync(`public/${file}`, 'utf8')) as T;
const finder = createPlaceFinder(read<Gazetteer>(`${mapFolder}/places.json`));
const history = createHistoryFinder(read<PlaceHistory>(`${historyFolder}/places.json`));

const person = (id: string, name: string, ...lines: readonly string[]): string =>
  [`0 @${id}@ INDI`, `1 NAME ${name}`, ...lines].join('\n');

const event = (tag: string, date: string, place = ''): string =>
  [`1 ${tag}`, ...(date ? [`2 DATE ${date}`] : []), ...(place ? [`2 PLAC ${place}`] : [])].join(
    '\n',
  );

const tree = buildFamilyTree(
  parseRecords(
    [
      '0 HEAD',
      person(
        'MAREN',
        'Maren /Hansdatter/',
        event('BIRT', '3 MAR 1851', 'Hjortlund Sogn, Ribe Herred, Ribe Amt, Danmark'),
        event('OCCU', '1870', 'Farup, Ribe Amt'),
        event('DEAT', '1931', 'Kalvslund Sogn, Ribe Amt'),
        event('BURI', '1931', 'Ribe'),
        '1 FAMS @F@',
      ),
      person(
        'HANS',
        'Hans /Jensen/',
        event('BIRT', '1848', 'Vester Vedsted, Ribe Amt'),
        event('IMMI', '1884', 'New York, USA'),
        '1 FAMS @F@',
      ),
      person(
        'JENS',
        'Jens /Hansen/',
        event('BIRT', '1876', 'Kalvslund, Ribe'),
        event('RESI', '1905', 'Dubuque, Iowa, USA'),
        event('RESI', '1920', 'Kalvslund, Ribe'),
        event('DEAT', '1950'),
        '1 FAMC @F@',
      ),
      person(
        'ANE',
        'Ane /Nielsen/',
        event('BIRT', '1870', 'Haderslev, Danmark'),
        event('DEAT', '1919', 'Haderslev, Danmark'),
      ),
      person(
        'IDA',
        'Ida /Falk/',
        event('BIRT', '1990', 'Ribe'),
        event('RESI', '2010', 'Voss, Norge'),
      ),
      person('PER', 'Per /Berg/', event('BIRT', '1840'), event('CHR', '1840', 'Ribe')),
      person(
        'OLE',
        'Ole /Olsen/',
        event('BIRT', '1810'),
        event('CENS', '1845', 'Jylland, Danmark'),
      ),
      person(
        'NORA',
        'Nora /Berg/',
        event('BIRT', '1870', 'Voss, Norge'),
        event('EMIG', '1888', 'Voss, Norge'),
        event('RESI', '1890', 'Chicago, Illinois, USA'),
      ),
      person('EVA', 'Eva /Falk/'),
      '0 @F@ FAM\n1 HUSB @HANS@\n1 WIFE @MAREN@\n1 CHIL @JENS@\n1 MARR\n2 DATE 1874\n2 PLAC Ribe Domkirke',
      '0 TRLR',
    ].join('\n'),
  ),
);

const chaptersOf = (id: string): readonly Chapter[] => {
  const found = tree.people.get(id);
  if (!found) throw new Error(id);
  return listChapters(tree, found, { finder, history, homeCountry: 'DK', thisYear: 2026 });
};
const outline = (id: string): readonly string[] =>
  chaptersOf(id).map(({ place, span }) => `${place?.name} ${span ? describeSpan(span) : ''}`);
const eventsOf = (id: string): readonly string[] =>
  chaptersOf(id).flatMap(({ events }) => events.map((told) => told.id));

describe('listChapters', () => {
  it('follows a person from place to place, and trusts where the children were born', () => {
    expect(outline('MAREN')).toEqual([
      'Hjortlund Sogn 1851–1870',
      'Farup 1870–1876',
      'Kalvslund 1876–1931',
    ]);
  });

  it('tells about a wedding away from home where the person lived', () => {
    const [, farup] = chaptersOf('MAREN');
    expect(farup.moments.map(({ event: { tag } }) => tag)).toContain('MARR');
  });

  it('stops at the last sign of life when nobody knows the death', () => {
    expect(outline('HANS').at(-1)).toBe('New York 1884');
  });

  it('recognises a place somebody came back to', () => {
    expect(chaptersOf('JENS').map(({ isReturn }) => isReturn)).toEqual([false, false, true]);
    expect(outline('JENS').at(-1)).toBe('Kalvslund 1920–1950');
  });

  it('says when the tree does not tell where somebody was', () => {
    const [home, away, back] = chaptersOf('JENS');
    expect(home.gap).toEqual({ from: 1876, to: 1905 });
    expect(away.gap).toBeUndefined();
    expect(back.gap).toEqual({ from: 1920, to: 1950 });
  });

  it('counts an emigration as the last time somebody was seen at home', () => {
    expect(chaptersOf('NORA')[0]).toMatchObject({ span: { from: 1870, to: 1890 } });
    expect(chaptersOf('NORA')[0].gap).toBeUndefined();
  });

  it('goes on until today for the living, without asking where they are', () => {
    const chapters = chaptersOf('IDA');
    expect(outline('IDA').at(-1)).toBe('Voss 2010–2026');
    expect(chapters.at(-1)?.gap).toBeUndefined();
  });

  it('begins with the baptism when the birth has no place', () => {
    expect(outline('PER')).toEqual(['Ribe 1840']);
    expect(outline('OLE')).toEqual(['undefined 1810–1845', 'Jylland 1845']);
  });

  it('has facts about a place, and none about a whole region', () => {
    expect(chaptersOf('MAREN')[0].facts?.parish?.name).toBe('Hjortlund');
    expect(chaptersOf('OLE').at(-1)?.facts).toBeUndefined();
  });

  it('tells each world event once, in the country the person was in, while they were alive', () => {
    const [home, away, back] = chaptersOf('JENS');
    expect(home.events.map(({ id }) => id)).toContain('dkDairy');
    expect(away.events.map(({ id }) => id)).toContain('usWarOne');
    expect(back.events.map(({ id }) => id)).toContain('dkOccupation');
    const told = eventsOf('JENS');
    expect(new Set(told).size).toBe(told.length);
    expect(eventsOf('MAREN')).not.toContain('dkBridge');
  });

  it('knows that Haderslev was German in between', () => {
    const told = eventsOf('ANE');
    expect(told).toContain('deEmpire');
    expect(told).not.toContain('dkKrone');
  });

  it('has nothing to tell without a date or a place', () => {
    expect(chaptersOf('EVA')).toEqual([]);
  });
});
