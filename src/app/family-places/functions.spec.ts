import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { createPlaceFinder } from '../gazetteer/functions';
import { Gazetteer } from '../gazetteer/models';
import { parseRecords } from '../gedcom/functions';
import { ancestorsOf } from '../kinship/functions';
import { mapFolder } from '../world-map/constants';
import {
  describeYears,
  findFamilyPlaces,
  findHeartland,
  findHomeCountry,
  findJourney,
} from './functions';
import { FamilyPlace } from './models';

const finder = createPlaceFinder(
  JSON.parse(readFileSync(`public/${mapFolder}/places.json`, 'utf8')) as Gazetteer,
);

const tree = buildFamilyTree(
  parseRecords(
    [
      '0 HEAD',
      '0 @I1@ INDI\n1 NAME Ida /Holm/\n1 BIRT\n2 DATE 1960\n2 PLAC Ribe, Danmark\n1 FAMC @F1@',
      '0 @I2@ INDI\n1 NAME Jens /Holm/\n1 SEX M\n1 BIRT\n2 DATE 1930\n2 PLAC Ribe Sogn\n1 RESI\n2 DATE 1955\n2 PLAC Chicago, Illinois, USA\n1 DEAT\n2 DATE 1990\n2 PLAC Strandgade 5, Ribe\n1 FAMS @F1@',
      '0 @I3@ INDI\n1 NAME Ane /Friis/\n1 SEX F\n1 BIRT\n2 DATE 1932\n2 PLAC Dalby\n1 FAMS @F1@',
      '0 @I4@ INDI\n1 NAME Ole /Holm/\n1 BIRT\n2 DATE 1900\n2 PLAC On the ice\n3 MAP\n4 LATI N72.5\n4 LONG W40.25',
      '0 @I5@ INDI\n1 NAME Per /Holm/\n1 BIRT\n2 DATE 1901\n2 PLAC Grandfather’s barn',
      '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@\n1 MARR\n2 DATE 1957\n2 PLAC Ribe',
      '0 TRLR',
    ].join('\n'),
  ),
);
const everyone = [...tree.people.values()].map((person) => ({ person, line: undefined }));
const home = findHomeCountry(tree, finder);
const places = findFamilyPlaces(everyone, finder, home);
const placeNamed = (name: string) => places.find((place) => place.name.startsWith(name));

describe('findFamilyPlaces', () => {
  it('takes home to be the country most places are in', () => {
    expect(home).toBe('DK');
  });

  it('gathers every way of writing a place, and counts a wedding once', () => {
    const ribe = placeNamed('Ribe');
    expect(ribe?.moments.map(({ event, people }) => [event.tag, people.length])).toEqual([
      ['BIRT', 1],
      ['MARR', 2],
      ['BIRT', 1],
      ['DEAT', 1],
    ]);
    expect(ribe && describeYears(ribe)).toBe('1930–1990');
    expect(ribe?.personIds.size).toBe(3);
  });

  it('trusts the coordinates in a file, whatever the place is called', () => {
    expect(placeNamed('On the ice')?.point).toBeDefined();
  });

  it('keeps places that are not on the map', () => {
    expect(placeNamed('Grandfather')).toMatchObject({ point: undefined, firstYear: 1901 });
  });

  it('gives a place the colour of the line it belongs to', () => {
    const start = tree.people.get('I1');
    const members = (start ? ancestorsOf(tree, start) : []).map(({ person }) => ({
      person,
      line: person.id === 'I2' ? ('ff' as const) : undefined,
    }));
    const [ribe] = findFamilyPlaces(members, finder, home);
    expect(ribe.line).toBe('ff');
  });
});

describe('findJourney', () => {
  it('follows a person from place to place', () => {
    const [ribe, chicago] = [placeNamed('Ribe')?.point, placeNamed('Chicago')?.point];
    expect(findJourney(places, 'I2')).toEqual([ribe, chicago, ribe]);
  });
});

describe('findHeartland', () => {
  const visitedBy = (name: string, count: number): FamilyPlace => ({
    key: name,
    name,
    point: finder.find(name, 'DK'),
    country: 'DK',
    isRegion: false,
    moments: [],
    personIds: new Set(Array.from({ length: count }, (_, index) => `${name} ${index}`)),
    line: undefined,
    era: 'common',
    firstYear: undefined,
    lastYear: undefined,
  });

  it('starts where most of the family was, not halfway to the one who left', () => {
    const [ribe, varde, chicago] = [
      visitedBy('Ribe', 6),
      visitedBy('Varde', 3),
      visitedBy('Chicago, Illinois, USA', 1),
    ];
    const heartland = findHeartland([ribe, varde, chicago]);
    expect(heartland?.left).toBeGreaterThan(chicago.point?.x ?? Infinity);
    expect(heartland?.left).toBeLessThan(ribe.point?.x ?? 0);
  });

  it('has nowhere to start when nothing is on the map', () => {
    expect(findHeartland([{ ...visitedBy('Ribe', 1), point: undefined }])).toBeUndefined();
  });
});
