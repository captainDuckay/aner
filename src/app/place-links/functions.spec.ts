import { describe, expect, it } from 'vite-plus/test';
import danish from '../../translations/da.json';
import english from '../../translations/en.json';
import { showTranslations } from '../language/functions';
import { project } from '../projection/functions';
import { worldWidth } from '../world-map/constants';
import { listPlaceLinks } from './functions';
import { SoughtPlace } from './models';

const place: SoughtPlace = {
  name: 'Hjortlund Sogn',
  country: 'DK',
  point: project(8.8055, 55.4041, worldWidth),
  span: { from: 1851, to: 1870 },
  parish: { name: 'Hjortlund', page: '3-5/0855', laterPage: 'hjortlund-sogn-ribe-herred' },
};
const urlsFor = (changes: Partial<SoughtPlace>): readonly string[] =>
  listPlaceLinks({ ...place, ...changes }).map(({ url }) => decodeURIComponent(url));

describe('listPlaceLinks', () => {
  it('points to the page about the parish, and to what others have about it', () => {
    expect(urlsFor({})).toEqual([
      'https://runeberg.org/trap/3-5/0855.html',
      'https://trap5.lex.dk/sogn/hjortlund-sogn-ribe-herred/',
      'https://arkiv.dk/soeg?searchString=Hjortlund',
      'https://www.kb.dk/danmarksetfraluften/#zoom=13&lat=55.4041&lng=8.8055',
      'https://historiskatlas.dk/@55.4041,8.8055,14z',
      'https://www2.statsbiblioteket.dk/mediestream/avis/search/"Hjortlund" AND iso_date:[1851-01-01 TO 1870-12-31]',
      'https://en.wikipedia.org/w/index.php?search=Hjortlund',
    ]);
  });

  it('names the parish the page is about, also when it is a neighbour', () => {
    const [page, , pictures] = listPlaceLinks({ ...place, name: 'Nørregård' });
    expect(page.title).toBe('Hjortlund as it was around 1900');
    expect(pictures.title).toBe('Pictures and papers from Nørregård');
  });

  it('leaves out maps without a point and newspapers without a year', () => {
    const urls = urlsFor({ point: undefined, span: undefined, parish: undefined });
    expect(urls).toHaveLength(2);
  });

  it('uses the name a place has at home', () => {
    expect(urlsFor({ name: 'Copenhagen', parish: undefined })[0]).toContain('København');
  });

  it('finds the Danish article about a parish', () => {
    showTranslations('da', danish);
    expect(urlsFor({}).at(-1)).toBe('https://da.wikipedia.org/w/index.php?search=Hjortlund Sogn');
    showTranslations('en', english);
  });

  it('has something for every country', () => {
    const last = 'https://en.wikipedia.org/w/index.php?search=Hjortlund';
    expect(urlsFor({ country: 'BR' })).toEqual([last]);
    expect(urlsFor({ country: undefined })).toEqual([last]);
    expect(urlsFor({ country: 'DE' })).toHaveLength(2);
    expect(urlsFor({ country: 'GB' })[0]).toContain('maps.nls.uk');
  });

  it('writes the years the way each newspaper archive wants them', () => {
    const newspapersIn = (country: string): string | undefined =>
      urlsFor({ country }).find((url) => url.includes('1851'));
    expect(newspapersIn('NO')).toContain('fromDate=18510101&toDate=18701231');
    expect(newspapersIn('SE')).toContain('from=1851-01-01&to=1870-12-31');
    expect(newspapersIn('NL')).toContain('(date _gte_ "01-01-1851")');
    expect(newspapersIn('US')).toContain('dates=1851/1870');
  });
});
