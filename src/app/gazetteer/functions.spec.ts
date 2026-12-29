import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { mapFolder, worldWidth } from '../world-map/constants';
import { project } from '../projection/functions';
import { createPlaceFinder, distanceBetween } from './functions';
import { Gazetteer } from './types';

const finder = createPlaceFinder(
  JSON.parse(readFileSync(`public/${mapFolder}/places.json`, 'utf8')) as Gazetteer,
);

const kilometresFrom = (
  place: string,
  longitude: number,
  latitude: number,
  home?: string,
): number => {
  const found = finder.find(place, home);
  if (!found) return Infinity;
  const unitsAtEquator = distanceBetween(found, project(longitude, latitude, worldWidth));
  return (unitsAtEquator / worldWidth) * 40_075 * Math.cos((latitude * Math.PI) / 180);
};

describe('createPlaceFinder', () => {
  it.each([
    ['Sønderho, Fanø, Ribe, Danmark', 8.47, 55.35],
    ['Sønderho sogn, Ribe amt, Danmark', 8.47, 55.35],
    ['Strandgade 5, Sønderho, Danmark', 8.47, 55.35],
    ['Ribe Domkirke, Danmark', 8.77, 55.33],
    ['Københavns Rådhus, Danmark', 12.57, 55.68],
    ['Vor Frue Kirke Kamstrup Roskilde, Danmark', 12.08, 55.64],
    ['Øresundsvej 4, København S, Danmark', 12.57, 55.68],
    ['København, Danmark', 12.57, 55.68],
    ['Copenhagen, Denmark', 12.57, 55.68],
    ['Aabenraa, Dänemark', 9.42, 55.04],
    ['Voss, Hordaland, Norge', 6.42, 60.63],
    ['Kinsale, Cork, Irland', -8.52, 51.7],
    ['Danzig, Preussen', 18.65, 54.35],
    ['Springfield, Illinois, USA', -89.65, 39.8],
    ['Springfield, MA, USA', -72.59, 42.1],
    ['Springfield, Ohio, United States', -83.8, 39.9],
  ])('finds %s', (place, longitude, latitude) => {
    expect(kilometresFrom(place, longitude, latitude)).toBeLessThan(15);
  });

  it('lets the county decide between places with the same name', () => {
    const [north, south] = ['Hjørring', 'Vejle'].map((county) =>
      finder.find(`Vester Hjermitslev, ${county} amt, Danmark`, undefined),
    );
    expect(north).toBeDefined();
    expect(south?.name).toBe('Vejle amt');
  });

  it('looks at home first when the country is left out', () => {
    expect(kilometresFrom('Ribe', 8.77, 55.33, 'DK')).toBeLessThan(5);
    expect(finder.find('Kinsale, Cork', 'DK')?.country).toBe('IE');
  });

  it('says when it only knows the area', () => {
    expect(finder.find('Nowhere Farm, Cork, Ireland', undefined)).toMatchObject({
      name: 'Cork',
      isRough: true,
    });
    expect(finder.find('Illinois, USA', undefined)?.isRough).toBe(true);
  });

  it('does not guess about a name it does not know', () => {
    expect(finder.find('Xyzzy', 'DK')).toBeUndefined();
    expect(finder.find('at sea', 'DK')).toBeUndefined();
    expect(finder.find('Grandfather’s barn', 'DK')).toBeUndefined();
    expect(finder.find('North Sea', 'GB')).toBeUndefined();
    expect(finder.find('Danmark', 'DK')).toBeUndefined();
  });
});
