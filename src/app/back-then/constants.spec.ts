import { describe, expect, it } from 'vite-plus/test';
import { listPlaceLinks } from '../place-links/functions';
import { sitesByCountry } from './constants';

const namesOf = (code?: string): readonly string[] =>
  sitesByCountry
    .filter((entry) => entry.code === code)
    .flatMap(({ sites }) => sites.map(({ name }) => name));

describe('sitesByCountry', () => {
  it.each(sitesByCountry.map(({ code }) => code))(
    'names every site a chapter leads to in %s',
    (code) => {
      const links = listPlaceLinks({
        name: 'Hjortlund',
        country: code,
        point: { x: 1, y: 1 },
        span: { from: 1851, to: 1870 },
        parish: { name: 'Hjortlund', page: '3-5/0855', laterPage: 'hjortlund-sogn-ribe-herred' },
      });
      const sources = new Set(links.map(({ source }) => source));
      expect([...sources].sort()).toEqual([...new Set([...namesOf(code), ...namesOf()])].sort());
    },
  );
});
