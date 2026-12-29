import { describe, expect, it } from 'vite-plus/test';
import { Parish, PlaceFacts } from '../place-history/models';
import { countPeople, countWork, tellPlace } from './functions';

const parish: Parish = {
  name: 'Lindby',
  x: 0,
  y: 0,
  page: '3-5/0001',
  people: [
    [1801, 200],
    [1840, 300],
    [1901, 1400],
  ],
  homes: 210,
  work: [700, 0, 200, 90, 0, 5, 5, 0, 0],
  animals: [1898, 50, 1200, 80, 90],
  sights: ['school', 'inn', 'mill'],
};
const facts: PlaceFacts = {
  parish,
  isNearby: false,
  station: { name: 'Lindby', x: 0, y: 0, year: 1874, km: 1 },
};
const anna = { name: 'Anna', birthYear: 1880 };
const tell = (given: PlaceFacts, from: number, to: number, resident = anna): string =>
  tellPlace(given, 'Lindby Sogn', { from, to }, resident).join(' ');

describe('tellPlace', () => {
  it('describes a parish around 1900', () => {
    expect(tell(facts, 1890, 1930)).toBe(
      'In 1901, 1,400 people lived in the parish of Lindby, in 210 homes. ' +
        'In 1898 the farms kept 50 horses, 1,200 cattle, 80 sheep and 90 pigs. ' +
        'Around 1900 there was a school, an inn and a mill. ' +
        'The railway came to Lindby in 1874, 6 years before Anna was born.',
    );
  });

  it('leaves out what belongs to another time', () => {
    expect(tell(facts, 1800, 1830, { name: 'Ole', birthYear: 1800 })).toBe(
      'In 1801, 200 people lived in the parish of Lindby.',
    );
    expect(tell(facts, 1960, 2000)).toBe('');
  });

  it('calls a town by its name alone', () => {
    const town = { ...facts, parish: { ...parish, isTown: true, animals: undefined, sights: [] } };
    expect(tell(town, 1900, 1901)).toContain('In 1901, 1,400 people lived in Lindby. ');
  });

  it('tells how old somebody was when the railway came', () => {
    const born = (birthYear: number) => ({ name: 'Anna', birthYear });
    expect(tell(facts, 1860, 1900, born(1860))).toContain('in 1874, when Anna was about 14.');
    expect(tell(facts, 1874, 1900, born(1874))).toContain('in 1874, the year Anna was born.');
    expect(tell(facts, 1875, 1900, born(1875))).toContain('in 1874, a year before Anna was born.');
  });

  it('says so when it speaks of another place', () => {
    const near = {
      ...facts,
      isNearby: true,
      station: { name: 'Bakke', x: 0, y: 0, year: 1874, km: 6 },
    };
    const told = tellPlace(near, 'Nørregård', { from: 1880, to: 1900 }, anna).join(' ');
    expect(told).toContain('There are no old figures for this place, but there are for Lindby');
    expect(told).toContain('The nearest railway station we know of, Bakke, opened in 1874');
  });
});

describe('the figures as bars', () => {
  it('compares how many lived there', () => {
    expect(countPeople(facts, { from: 1880, to: 1900 }).at(-1)).toEqual({
      label: '1901',
      share: 100,
      value: '1,400',
    });
    expect(countPeople(facts, { from: 1960, to: 1990 })).toEqual([]);
  });

  it('puts the most common work first, and leaves out what hardly anyone did', () => {
    const span = { from: 1880, to: 1900 };
    expect(countWork(facts, span).map(({ label, value }) => `${label} ${value}`)).toEqual([
      'Farming 70%',
      'Crafts and industry 20%',
      'Trade 9%',
    ]);
    expect(countWork({ ...facts, parish: undefined }, span)).toEqual([]);
  });
});
