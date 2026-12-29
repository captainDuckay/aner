import { describe, expect, it } from 'vite-plus/test';
import { normaliseForSearch, placeKey } from './functions';

describe('normaliseForSearch', () => {
  it('lets a plain keyboard find names with other letters', () => {
    expect(normaliseForSearch('Kjærsgaard Sørensen')).toBe(
      normaliseForSearch('kjaersgård sorensen'),
    );
    expect(normaliseForSearch('Łukasz Weiß')).toBe('lukasz weiss');
  });
});

describe('placeKey', () => {
  it.each([
    ['Sønderho Sogn', 'sonderho'],
    ['Åbenrå', 'abenra'],
    ['Aabenraa Amt', 'abenra'],
    ['Co. Cork', 'cork'],
    ['St. Ives', 'st ives'],
    ['Skt. Peders Sogn', 'st peders'],
    ['Sdr. Bork', 'sonder bork'],
  ])('reads %s as %s', (name, key) => {
    expect(placeKey(name)).toBe(key);
  });
});
