import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { mapFolder, worldWidth } from '../world-map/constants';
import { project } from '../projection/functions';
import { createPlaceFinder, distanceBetween } from './functions';
import { Gazetteer } from './models';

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

  it.each(['Of, Ribe, Danmark', 'of Ribe, Danmark', 'Near Ribe, Danmark', 'Prob. Ribe, Danmark'])(
    'names the place alone in %j',
    (place) => {
      expect(finder.find(place, undefined)?.name).toBe('Ribe');
    },
  );

  it('looks at home first when the country is left out', () => {
    expect(kilometresFrom('Ribe', 8.77, 55.33, 'DK')).toBeLessThan(5);
    expect(finder.find('Kinsale, Cork', 'DK')?.country).toBe('IE');
  });

  it.each([
    ['London', 'GB'],
    ['Paris', 'FR'],
    ['New York', 'US'],
    ['Rom', 'IT'],
    ['Probably the Hotel Cluny, Paris', 'FR'],
    ['Suffolk Place, London', 'GB'],
    ['Virginia', 'US'],
    ['Lynn, MA', 'US'],
    ['Philadelphia, Penn.', 'US'],
    ['Plains, Georgia', 'US'],
    ['Tbilisi, Georgia', 'GE'],
    ['Haworth, Yorks.', 'GB'],
    ['Bergen', 'NO'],
  ])('knows where %s is without being told the country', (place, country) => {
    expect(finder.find(place, undefined)?.country).toBe(country);
  });

  it('does not send a family abroad when they have the name at home', () => {
    expect(finder.find('London', 'DK')?.country).toBe('GB');
    expect(finder.find('Paris', 'DK')?.country).toBe('FR');
    expect(finder.find('London', 'CA')?.country).toBe('CA');
    expect(finder.find('Boston', 'GB')?.country).toBe('GB');
    expect(finder.find('Essex', 'US')?.country).toBe('US');
  });

  it.each([
    ['Gawthorpe, Yorkshire, England', -1.3, 54],
    ['Boveney, Bucks, Eng', -0.8, 51.8],
    ['Llandwrog, Caernarvonshire, Wales', -4.1, 53.1],
    ['Rathfriland, Down, Ireland', -5.9, 54.35],
  ])('still knows the old county in %s', (place, longitude, latitude) => {
    expect(kilometresFrom(place, longitude, latitude)).toBeLessThan(35);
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
