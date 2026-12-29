import { describe, expect, it } from 'vite-plus/test';
import { countryOfPlace } from './functions';

describe('countryOfPlace', () => {
  it.each([
    ['Ribe, Danmark', 'archives.denmark'],
    ['Vester Vedsted, Ribe', 'archives.denmark'],
    ['Skejby, Århus', 'archives.denmark'],
    ['Hvidbjerg, Thisted Amt', 'archives.denmark'],
    ['Leeds, Yorkshire, England', 'archives.englandAndWales'],
    ['Chicago, Illinois, USA', 'archives.unitedStates'],
    ['Long Island, New York', 'archives.unitedStates'],
    ['Boston, MA', 'archives.unitedStates'],
    ['Lancaster County, Penn.', 'archives.unitedStates'],
    ['Boveney, Bucks, Eng', 'archives.englandAndWales'],
    ['Haworth, Yorks.', 'archives.englandAndWales'],
    ['Skibbereen, Co. Cork', 'archives.ireland'],
    ['København', 'archives.denmark'],
    ['Aberdeen, Scotland', undefined],
    ['MA', undefined],
    ['Ypern, Belgien', 'archives.belgium'],
    ['Somewhere', undefined],
  ])('places %s in %s', (place, name) => {
    expect(countryOfPlace(place)?.name).toBe(name);
  });
});
