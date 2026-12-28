import { Archive, Country } from './models';

export const worldwideArchives: readonly Archive[] = [
  {
    name: 'FamilySearch',
    url: 'https://www.familysearch.org',
    holds: 'Church books and censuses from most countries. Free, with an account.',
  },
];

export const countries: readonly Country[] = [
  {
    name: 'Denmark',
    placeNames: ['denmark', 'danmark', 'danemark'],
    regionEnding: ' amt',
    archives: [
      {
        name: 'Danish National Archives',
        url: 'https://en.rigsarkivet.dk',
        holds: 'Scanned church books and censuses.',
      },
      {
        name: 'Danish Family Search',
        url: 'https://www.danishfamilysearch.dk',
        holds: 'Searchable censuses, with links to the church books of each parish.',
      },
      {
        name: 'Link-Lives',
        url: 'https://link-lives.dk',
        holds: 'The same person followed from census to census and to the burial.',
      },
    ],
  },
  {
    name: 'Norway',
    placeNames: ['norway', 'norge', 'norwegen', 'noreg'],
    archives: [
      {
        name: 'Digitalarkivet',
        url: 'https://www.digitalarkivet.no',
        holds: 'Church books, censuses and emigrant lists.',
      },
    ],
  },
  {
    name: 'Sweden',
    placeNames: ['sweden', 'sverige', 'schweden'],
    archives: [
      {
        name: 'Riksarkivet',
        url: 'https://sok.riksarkivet.se',
        holds: 'Household books, church books and censuses.',
      },
    ],
  },
  {
    name: 'Iceland',
    placeNames: ['iceland', 'island', 'ísland'],
    archives: [
      {
        name: 'Manntal',
        url: 'https://manntal.skjalasafn.is',
        holds: 'Icelandic censuses from 1703.',
      },
    ],
  },
  {
    name: 'Germany',
    placeNames: ['germany', 'deutschland', 'tyskland', 'preussen', 'prussia', 'schleswig-holstein'],
    archives: [
      {
        name: 'Matricula',
        url: 'https://data.matricula-online.eu',
        holds: 'Scanned church books, mostly Catholic.',
      },
      {
        name: 'CompGen',
        url: 'https://www.compgen.de',
        holds: 'Local family books, address books and place names.',
      },
    ],
  },
  {
    name: 'Austria',
    placeNames: ['austria', 'österreich', 'østrig'],
    archives: [
      {
        name: 'Matricula',
        url: 'https://data.matricula-online.eu',
        holds: 'Scanned church books from most dioceses.',
      },
    ],
  },
  {
    name: 'Netherlands',
    placeNames: ['netherlands', 'nederland', 'holland'],
    archives: [
      {
        name: 'Open Archives',
        url: 'https://www.openarchieven.nl',
        holds: 'Births, marriages and deaths from Dutch and Belgian archives.',
      },
      {
        name: 'WieWasWie',
        url: 'https://www.wiewaswie.nl',
        holds: 'Civil records and church books.',
      },
    ],
  },
  {
    name: 'Belgium',
    placeNames: ['belgium', 'belgie', 'belgique'],
    archives: [
      {
        name: 'State Archives of Belgium',
        url: 'https://agatha.arch.be/en/',
        holds: 'Church books and civil records.',
      },
    ],
  },
  {
    name: 'France',
    placeNames: ['france', 'frankrig', 'frankreich'],
    archives: [
      {
        name: 'FranceArchives',
        url: 'https://francearchives.gouv.fr',
        holds: 'The way to the church and civil records of each département.',
      },
    ],
  },
  {
    name: 'Italy',
    placeNames: ['italy', 'italia', 'italien'],
    archives: [
      {
        name: 'Antenati',
        url: 'https://antenati.cultura.gov.it',
        holds: 'Civil records from the state archives.',
      },
    ],
  },
  {
    name: 'Poland',
    placeNames: ['poland', 'polska', 'polen'],
    archives: [
      {
        name: 'Geneteka',
        url: 'https://geneteka.genealodzy.pl',
        holds: 'An index of parish and civil records, made by volunteers.',
      },
    ],
  },
  {
    name: 'England and Wales',
    placeNames: ['england', 'wales', 'united kingdom', 'uk', 'great britain'],
    archives: [
      {
        name: 'FreeBMD',
        url: 'https://www.freebmd.org.uk',
        holds: 'Births, marriages and deaths from 1837.',
      },
      {
        name: 'FreeREG',
        url: 'https://www.freereg.org.uk',
        holds: 'Baptisms, marriages and burials from parish registers.',
      },
      {
        name: 'FreeCEN',
        url: 'https://www.freecen.org.uk',
        holds: 'Censuses from the 1800s.',
      },
    ],
  },
  {
    name: 'Ireland',
    placeNames: ['ireland', 'eire', 'irland'],
    archives: [
      {
        name: 'IrishGenealogy.ie',
        url: 'https://www.irishgenealogy.ie',
        holds: 'Civil records and church records.',
      },
      {
        name: 'National Archives of Ireland',
        url: 'https://nationalarchives.ie',
        holds: 'The censuses of 1901 and 1911.',
      },
    ],
  },
  {
    name: 'United States',
    placeNames: ['united states', 'usa', 'u.s.a.', 'united states of america', 'us'],
    archives: [
      {
        name: 'National Archives',
        url: 'https://www.archives.gov/research/genealogy',
        holds: 'Where to find censuses, military and immigration records.',
      },
      {
        name: 'Statue of Liberty and Ellis Island',
        url: 'https://www.statueofliberty.org/arrival-search/',
        holds: 'Passengers who arrived in New York.',
      },
      {
        name: 'Chronicling America',
        url: 'https://www.loc.gov/collections/chronicling-america/',
        holds: 'Old newspapers, with obituaries and notices.',
      },
    ],
  },
  {
    name: 'Canada',
    placeNames: ['canada'],
    archives: [
      {
        name: 'Library and Archives Canada',
        url: 'https://library-archives.canada.ca',
        holds: 'Censuses, immigration and military records.',
      },
    ],
  },
  {
    name: 'Australia',
    placeNames: ['australia', 'australien'],
    archives: [
      {
        name: 'Trove',
        url: 'https://trove.nla.gov.au',
        holds: 'Newspapers with family notices and obituaries.',
      },
    ],
  },
  {
    name: 'New Zealand',
    placeNames: ['new zealand'],
    archives: [
      {
        name: 'Papers Past',
        url: 'https://paperspast.natlib.govt.nz',
        holds: 'Newspapers with family notices and obituaries.',
      },
    ],
  },
];
