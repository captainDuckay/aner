import { describe, expect, it } from 'vite-plus/test';
import { FamilyPlace } from '../family-places/models';
import { drawJourney, findRoomForNames, listMarkers } from './functions';

const placeAt = (key: string, x: number, y: number, people = 1): FamilyPlace => ({
  key,
  name: key,
  point: { x, y },
  country: undefined,
  isRegion: false,
  moments: [],
  personIds: new Set(Array.from({ length: people }, (_, index) => `${key}${index}`)),
  line: undefined,
  era: 'common',
  firstYear: undefined,
  lastYear: undefined,
});

describe('listMarkers', () => {
  it('draws larger dots where more people were, and none for unknown places', () => {
    const lost = { ...placeAt('Lost', 0, 0), point: undefined };
    const [many, one] = listMarkers([placeAt('Many', 1, 1, 9), placeAt('One', 5, 5), lost]);
    expect(many.radius).toBeGreaterThan(one.radius);
    expect(listMarkers([lost])).toEqual([]);
  });
});

describe('findRoomForNames', () => {
  const markers = listMarkers([placeAt('Bergen', 100, 100), placeAt('Voss', 120, 100)]);

  it('puts a name to the left when a neighbour is in the way', () => {
    expect([...findRoomForNames(markers, 1)]).toEqual([
      ['Bergen', 'left'],
      ['Voss', 'right'],
    ]);
  });

  it('has room to the right once the map is larger', () => {
    expect(findRoomForNames(markers, 10).get('Bergen')).toBe('right');
  });

  it('leaves out names there is no room for', () => {
    const crowd = listMarkers(
      Array.from({ length: 12 }, (_, index) => placeAt(`Village ${index}`, index * 3, 0)),
    );
    expect(findRoomForNames(crowd, 1).size).toBeLessThan(4);
  });
});

describe('drawJourney', () => {
  it('needs two places to go anywhere', () => {
    expect(drawJourney([{ x: 1, y: 2 }])).toBe('');
    expect(
      drawJourney([
        { x: 1, y: 2 },
        { x: 3, y: 4 },
      ]),
    ).toBe('M1 2L3 4');
  });
});
