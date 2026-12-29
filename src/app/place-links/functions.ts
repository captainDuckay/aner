import { currentLanguage, translate } from '../language/functions';
import { Language, TranslationKey } from '../language/types';
import { describeSpan } from '../life-chapters/functions';
import { Chapter, YearSpan } from '../life-chapters/models';
import { Point } from '../pan-zoom/models';
import { unproject } from '../projection/functions';
import { worldWidth } from '../world-map/constants';
import { countriesInEuropeana, namesAtHome } from './constants';
import { PlaceLink, SoughtPlace } from './models';
import { LinkKind } from './types';

type LinkMaker = (place: SoughtPlace, language: Language) => PlaceLink | undefined;

const kindOfPlace = /\s+(?:(?:dom|land|købstads?)?sogn|parish|socken|sokn)$/i;

const addressOf = (base: string, query: Readonly<Record<string, string>>): string =>
  `${base}?${Object.entries(query)
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join('&')}`;

const positionOf = (point: Point): { readonly lat: string; readonly lng: string } => {
  const { latitude, longitude } = unproject(point, worldWidth);
  return { lat: latitude.toFixed(4), lng: longitude.toFixed(4) };
};

const linkTo = (
  kind: LinkKind,
  title: TranslationKey,
  source: string,
  makeUrl: (place: SoughtPlace, language: Language) => string | undefined,
): LinkMaker => {
  return (place, language) => {
    const url = makeUrl(place, language);
    const name = kind === 'book' ? (place.parish?.name ?? place.name) : place.name;
    const values = { place: name, years: place.span && describeSpan(place.span) };
    return url ? { kind, title: translate(title, values), source, url } : undefined;
  };
};

const mapOf = (
  title: TranslationKey,
  source: string,
  makeUrl: (position: { readonly lat: string; readonly lng: string }) => string,
): LinkMaker => linkTo('map', title, source, ({ point }) => point && makeUrl(positionOf(point)));

const newspapers = (source: string, makeUrl: (name: string, span: YearSpan) => string): LinkMaker =>
  linkTo(
    'newspapers',
    'placeLinks.newspapers',
    source,
    ({ name, span }) => span && makeUrl(name, span),
  );

// The Danish articles about parishes are called "Hjortlund Sogn".
const nameOfArticle = ({ name, parish }: SoughtPlace, language: Language): string =>
  language === 'da' && parish?.name === name && !parish.isTown ? `${name} Sogn` : name;

const wikipedia = linkTo('article', 'placeLinks.lookUp', 'Wikipedia', (place, language) =>
  addressOf(`https://${language}.wikipedia.org/w/index.php`, {
    search: nameOfArticle(place, language),
  }),
);

const europeana = linkTo('pictures', 'placeLinks.pictures', 'Europeana', ({ name }) =>
  addressOf('https://www.europeana.eu/en/search', { query: name, qf: 'TYPE:"IMAGE"' }),
);

const danish: readonly LinkMaker[] = [
  linkTo(
    'book',
    'placeLinks.asItWasIn1900',
    'Trap Danmark, 1898–1906',
    ({ parish }) => parish && `https://runeberg.org/trap/${parish.page}.html`,
  ),
  linkTo(
    'book',
    'placeLinks.asItWasIn1960',
    'Trap Danmark, 1953–1972',
    ({ parish }) => parish?.laterPage && `https://trap5.lex.dk/sogn/${parish.laterPage}/`,
  ),
  linkTo('pictures', 'placeLinks.localPictures', 'arkiv.dk', ({ name }) =>
    addressOf('https://arkiv.dk/soeg', { searchString: name }),
  ),
  mapOf(
    'placeLinks.fromTheAir',
    'Danmark set fra luften',
    ({ lat, lng }) => `https://www.kb.dk/danmarksetfraluften/#zoom=13&lat=${lat}&lng=${lng}`,
  ),
  mapOf(
    'placeLinks.storiesNearby',
    'HistoriskAtlas.dk',
    ({ lat, lng }) => `https://historiskatlas.dk/@${lat},${lng},14z`,
  ),
  newspapers('Mediestream', (name, { from, to }) => {
    const search = `"${name}" AND iso_date:[${from}-01-01 TO ${to}-12-31]`;
    return `https://www2.statsbiblioteket.dk/mediestream/avis/search/${encodeURIComponent(search)}`;
  }),
];

const linkMakers: Readonly<Record<string, readonly LinkMaker[]>> = {
  DK: danish,
  FO: danish,
  NO: [
    newspapers('Nasjonalbiblioteket', (name, { from, to }) =>
      addressOf('https://www.nb.no/search', {
        q: name,
        mediatype: 'aviser',
        fromDate: `${from}0101`,
        toDate: `${to}1231`,
      }),
    ),
    linkTo('pictures', 'placeLinks.pictures', 'Nasjonalbiblioteket', ({ name }) =>
      addressOf('https://www.nb.no/search', { q: name, mediatype: 'bilder' }),
    ),
  ],
  SE: [
    newspapers('Svenska tidningar', (name, { from, to }) =>
      addressOf('https://tidningar.kb.se/search', {
        q: name,
        from: `${from}-01-01`,
        to: `${to}-12-31`,
      }),
    ),
    europeana,
  ],
  FI: [
    newspapers('Kansalliskirjasto', (name, { from, to }) =>
      addressOf('https://digi.kansalliskirjasto.fi/search', {
        query: name,
        startDate: `${from}-01-01`,
        endDate: `${to}-12-31`,
      }),
    ),
    europeana,
  ],
  NL: [
    newspapers('Delpher', (name, { from, to }) => {
      const limits = [`_gte_ "01-01-${from}"`, `_lte_ "31-12-${to}"`]
        .map((limit) => `&cql[]=${encodeURIComponent(`(date ${limit})`)}`)
        .join('');
      const search = addressOf('https://www.delpher.nl/nl/kranten/results', {
        query: name,
        coll: 'ddd',
      });
      return `${search}${limits}`;
    }),
    europeana,
  ],
  GB: [
    mapOf(
      'placeLinks.oldMaps',
      'National Library of Scotland',
      ({ lat, lng }) =>
        `https://maps.nls.uk/geo/explore/#zoom=14&lat=${lat}&lon=${lng}&layers=1&b=1`,
    ),
    europeana,
  ],
  IE: [
    linkTo('stories', 'placeLinks.childrensStories', 'dúchas.ie', ({ name }) =>
      addressOf('https://www.duchas.ie/en/cbes/stories', { SearchText: name }),
    ),
    europeana,
  ],
  US: [
    mapOf(
      'placeLinks.oldMaps',
      'topoView',
      ({ lat, lng }) => `https://ngmdb.usgs.gov/topoview/#lat=${lat}&lng=${lng}&zoom=13.00`,
    ),
    newspapers('Chronicling America', (name, { from, to }) =>
      addressOf('https://www.loc.gov/collections/chronicling-america/', {
        q: name,
        dates: `${from}/${to}`,
      }),
    ),
  ],
  AU: [
    newspapers('Trove', (name, { from, to }) =>
      addressOf('https://trove.nla.gov.au/search/category/newspapers', {
        keyword: `"${name}" date:[${from} TO ${to}]`,
      }),
    ),
  ],
  NZ: [
    newspapers('Papers Past', (name, { from, to }) =>
      addressOf('https://paperspast.natlib.govt.nz/newspapers', {
        query: name,
        start_date: `01-01-${from}`,
        end_date: `31-12-${to}`,
      }),
    ),
  ],
};

const searchNameOf = (name: string): string => {
  const short = name.replace(kindOfPlace, '').trim();
  return namesAtHome[short] ?? short;
};

export const soughtPlaceOf = ({ place, facts, span }: Chapter): SoughtPlace | undefined =>
  place && {
    name: facts?.parish && !facts.isNearby ? facts.parish.name : place.name,
    country: place.country,
    point: place.isRegion ? undefined : place.point,
    span,
    parish: facts?.parish,
  };

export const listPlaceLinks = (place: SoughtPlace): readonly PlaceLink[] => {
  const { country = '' } = place;
  const makers = linkMakers[country] ?? (countriesInEuropeana.includes(country) ? [europeana] : []);
  const sought = { ...place, name: searchNameOf(place.name) };
  return [...makers, wikipedia].flatMap((make) => make(sought, currentLanguage()) ?? []);
};
