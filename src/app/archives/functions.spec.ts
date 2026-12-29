import { describe, expect, it } from 'vite-plus/test';
import { countryOfPlace } from './functions';

describe('countryOfPlace', () => {
  it.each([
    ['Ribe, Danmark', 'archives.denmark'],
    ['Hvidbjerg, Thisted Amt', 'archives.denmark'],
    ['Leeds, Yorkshire, England', 'archives.englandAndWales'],
    ['Chicago, Illinois, USA', 'archives.unitedStates'],
    ['Long Island, New York', undefined],
    ['Ypern, Belgien', 'archives.belgium'],
    ['Somewhere', undefined],
  ])('places %s in %s', (place, name) => {
    expect(countryOfPlace(place)?.name).toBe(name);
  });
});
