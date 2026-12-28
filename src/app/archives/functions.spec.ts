import { describe, expect, it } from 'vite-plus/test';
import { countryOfPlace } from './functions';

describe('countryOfPlace', () => {
  it.each([
    ['Ribe, Danmark', 'Denmark'],
    ['Hvidbjerg, Thisted Amt', 'Denmark'],
    ['Leeds, Yorkshire, England', 'England and Wales'],
    ['Chicago, Illinois, USA', 'United States'],
    ['Long Island, New York', undefined],
    ['Somewhere', undefined],
  ])('places %s in %s', (place, name) => {
    expect(countryOfPlace(place)?.name).toBe(name);
  });
});
