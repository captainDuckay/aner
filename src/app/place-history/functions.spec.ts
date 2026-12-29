import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { project } from '../projection/functions';
import { worldWidth } from '../world-map/constants';
import { historyFolder, sights, workKinds } from './constants';
import { createHistoryFinder, isCalledAfter } from './functions';
import { PlaceHistory } from './models';

const history = JSON.parse(
  readFileSync(`public/${historyFolder}/places.json`, 'utf8'),
) as PlaceHistory;
const finder = createHistoryFinder(history);
const at = (longitude: number, latitude: number) => project(longitude, latitude, worldWidth);

const varde = at(8.4807, 55.6211);
const hjortlund = at(8.8055, 55.4041);

describe('factsAbout', () => {
  it('tells the town from the parish around it', () => {
    expect(finder.factsAbout(varde, ['Varde, Danmark']).parish?.isTown).toBe(true);
    const parish = finder.factsAbout(varde, ['Varde Landsogn, Ribe Amt']).parish;
    expect(parish).toMatchObject({ name: 'Varde', people: expect.arrayContaining([[1901, 466]]) });
    expect(parish?.isTown).toBeUndefined();
  });

  it('finds a parish by its name, also after a farm or before a church', () => {
    for (const text of ['Hjortlund Sogn, Ribe Amt', 'Nørregård, Hjortlund', 'Hjortlund Kirke']) {
      const { parish, isNearby } = finder.factsAbout(hjortlund, [text]);
      expect([parish?.name, isNearby], text).toEqual(['Hjortlund', false]);
    }
  });

  it('does not take the county for the town it is named after', () => {
    const { parish, isNearby } = finder.factsAbout(at(8.76, 55.34), ['Vilslev Mark, Ribe Amt']);
    expect(parish?.name === 'Ribe' && !isNearby).toBe(false);
  });

  it('says when the figures are from a neighbour', () => {
    expect(finder.factsAbout(hjortlund, ['Nørregård']).isNearby).toBe(true);
    expect(finder.factsAbout(at(9.8, 57.9), ['Skagerrak']).parish).toBeUndefined();
  });

  it('has no figures for Copenhagen, and does not borrow any', () => {
    const { parish } = finder.factsAbout(at(12.5629, 55.6745), ['Copenhagen, Denmark']);
    expect(parish).toBeUndefined();
  });

  it('knows when the railway came', () => {
    expect(finder.factsAbout(varde, ['Varde']).station).toMatchObject({
      name: 'Varde',
      year: 1874,
    });
    expect(finder.factsAbout(at(-1.55, 53.8), ['Leeds']).station?.year).toBe(1834);
  });
});

describe('isCalledAfter', () => {
  it('only accepts whole words', () => {
    expect(isCalledAfter('Haderslev Vestbanegård', 'Haderslev')).toBe(true);
    expect(isCalledAfter('Ribeauvillé', 'Ribe')).toBe(false);
  });
});

describe('the figures', () => {
  it('are complete and believable', () => {
    for (const { name, people = [], work, sights: seen = [] } of history.parishes) {
      const years = people.map(([year]) => year);
      expect(years, name).toEqual(years.toSorted((first, second) => first - second));
      expect(
        people.every(([, count]) => count > 0),
        name,
      ).toBe(true);
      expect(seen.every((sight) => sights.includes(sight))).toBe(true);
      if (work) expect(work, name).toHaveLength(workKinds.length);
    }
  });

  it('count as many people at work as there were in 1890', () => {
    const checked = history.parishes.flatMap(({ name, people = [], work }) => {
      const count = people.find(([year]) => year === 1890)?.[1];
      return work && count ? [{ name, count, sum: work.reduce((sum, part) => sum + part, 0) }] : [];
    });
    expect(checked.length).toBeGreaterThan(900);
    expect(checked.filter(({ count, sum }) => Math.abs(count - sum) > count / 100 + 1)).toEqual([]);
  });
});
