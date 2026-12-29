import { Site, SitesInCountry } from './models';

export const trapUrl = 'https://runeberg.org/trap/';
export const wikidataUrl = 'https://www.wikidata.org/';
export const smkUrl = 'https://open.smk.dk/';
export const commonsUrl = 'https://commons.wikimedia.org/';

const europeana: Site = {
  name: 'Europeana',
  url: 'https://www.europeana.eu/en',
  holds: 'backThen.pictures',
};

export const sitesByCountry: readonly SitesInCountry[] = [
  {
    country: 'archives.denmark',
    code: 'DK',
    sites: [
      { name: 'Trap Danmark, 1898–1906', url: trapUrl, holds: 'backThen.everyParish' },
      {
        name: 'Trap Danmark, 1953–1972',
        url: 'https://trap5.lex.dk/',
        holds: 'backThen.sameParishLater',
      },
      { name: 'arkiv.dk', url: 'https://arkiv.dk/', holds: 'backThen.localArchives' },
      {
        name: 'Danmark set fra luften',
        url: 'https://www.kb.dk/danmarksetfraluften/',
        holds: 'backThen.airPhotos',
      },
      {
        name: 'HistoriskAtlas.dk',
        url: 'https://historiskatlas.dk/',
        holds: 'backThen.mapsAndStories',
      },
      {
        name: 'Mediestream',
        url: 'https://www2.statsbiblioteket.dk/mediestream/avis',
        holds: 'backThen.newspapers',
      },
    ],
  },
  {
    country: 'archives.norway',
    code: 'NO',
    sites: [
      {
        name: 'Nasjonalbiblioteket',
        url: 'https://www.nb.no/search',
        holds: 'backThen.newspapersAndPictures',
      },
    ],
  },
  {
    country: 'archives.sweden',
    code: 'SE',
    sites: [
      {
        name: 'Svenska tidningar',
        url: 'https://tidningar.kb.se/',
        holds: 'backThen.newspapers',
      },
      europeana,
    ],
  },
  {
    country: 'backThen.finland',
    code: 'FI',
    sites: [
      {
        name: 'Kansalliskirjasto',
        url: 'https://digi.kansalliskirjasto.fi/',
        holds: 'backThen.newspapers',
      },
      europeana,
    ],
  },
  {
    country: 'archives.netherlands',
    code: 'NL',
    sites: [
      {
        name: 'Delpher',
        url: 'https://www.delpher.nl/nl/kranten',
        holds: 'backThen.newspapers',
      },
      europeana,
    ],
  },
  {
    country: 'backThen.britain',
    code: 'GB',
    sites: [
      {
        name: 'National Library of Scotland',
        url: 'https://maps.nls.uk/geo/explore/',
        holds: 'backThen.oldMaps',
      },
      europeana,
    ],
  },
  {
    country: 'archives.ireland',
    code: 'IE',
    sites: [
      {
        name: 'dúchas.ie',
        url: 'https://www.duchas.ie/en/cbes',
        holds: 'backThen.childrensStories',
      },
      europeana,
    ],
  },
  {
    country: 'archives.unitedStates',
    code: 'US',
    sites: [
      {
        name: 'topoView',
        url: 'https://ngmdb.usgs.gov/topoview/',
        holds: 'backThen.oldMaps',
      },
      {
        name: 'Chronicling America',
        url: 'https://www.loc.gov/collections/chronicling-america/',
        holds: 'backThen.newspapers',
      },
    ],
  },
  {
    country: 'archives.australia',
    code: 'AU',
    sites: [{ name: 'Trove', url: 'https://trove.nla.gov.au/', holds: 'backThen.newspapers' }],
  },
  {
    country: 'archives.newZealand',
    code: 'NZ',
    sites: [
      {
        name: 'Papers Past',
        url: 'https://paperspast.natlib.govt.nz/newspapers',
        holds: 'backThen.newspapers',
      },
    ],
  },
  { country: 'backThen.restOfEurope', code: 'DE', sites: [europeana] },
  {
    country: 'backThen.everywhere',
    sites: [{ name: 'Wikipedia', url: 'https://www.wikipedia.org/', holds: 'backThen.articles' }],
  },
];
