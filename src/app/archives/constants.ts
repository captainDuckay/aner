import { Archive, Country } from './models';
import {
  americanStateCodes,
  americanStates,
  australianStates,
  canadianProvinces,
  danishRegions,
  englishAndWelshCounties,
  irishCounties,
} from './regions';

export const worldwideArchives: readonly Archive[] = [
  {
    name: 'FamilySearch',
    url: 'https://www.familysearch.org',
    holds: 'archives.churchBooksAndCensusesFrom',
  },
];

export const countries: readonly Country[] = [
  {
    name: 'archives.denmark',
    placeNames: ['denmark', 'danmark', 'danemark'],
    regions: danishRegions,
    regionEnding: ' amt',
    archives: [
      {
        name: 'Danish National Archives',
        url: 'https://en.rigsarkivet.dk',
        inLanguage: { da: { name: 'Rigsarkivet', url: 'https://www.rigsarkivet.dk' } },
        holds: 'archives.scannedChurchBooksAndCensuses',
      },
      {
        name: 'Danish Family Search',
        url: 'https://www.danishfamilysearch.dk',
        holds: 'archives.searchableCensusesWithLinksTo',
      },
      {
        name: 'Link-Lives',
        url: 'https://link-lives.dk',
        holds: 'archives.samePersonFollowedFromCensus',
      },
    ],
  },
  {
    name: 'archives.norway',
    placeNames: ['norway', 'norge', 'norwegen', 'noreg'],
    archives: [
      {
        name: 'Digitalarkivet',
        url: 'https://www.digitalarkivet.no',
        holds: 'archives.churchBooksCensusesAndEmigrant',
      },
    ],
  },
  {
    name: 'archives.sweden',
    placeNames: ['sweden', 'sverige', 'schweden'],
    archives: [
      {
        name: 'Riksarkivet',
        url: 'https://sok.riksarkivet.se',
        holds: 'archives.householdBooksChurchBooksAnd',
      },
    ],
  },
  {
    name: 'archives.iceland',
    placeNames: ['iceland', 'island', 'ísland'],
    archives: [
      {
        name: 'Manntal',
        url: 'https://manntal.skjalasafn.is',
        holds: 'archives.icelandicCensusesFrom1703',
      },
    ],
  },
  {
    name: 'archives.germany',
    placeNames: ['germany', 'deutschland', 'tyskland', 'preussen', 'prussia', 'schleswig-holstein'],
    archives: [
      {
        name: 'Matricula',
        url: 'https://data.matricula-online.eu',
        holds: 'archives.scannedChurchBooksMostlyCatholic',
      },
      {
        name: 'CompGen',
        url: 'https://www.compgen.de',
        holds: 'archives.localFamilyBooksAddressBooks',
      },
    ],
  },
  {
    name: 'archives.austria',
    placeNames: ['austria', 'österreich', 'østrig'],
    archives: [
      {
        name: 'Matricula',
        url: 'https://data.matricula-online.eu',
        holds: 'archives.scannedChurchBooksFromMost',
      },
    ],
  },
  {
    name: 'archives.netherlands',
    placeNames: ['netherlands', 'nederland', 'nederlandene', 'holland'],
    archives: [
      {
        name: 'Open Archives',
        url: 'https://www.openarchieven.nl',
        holds: 'archives.birthsMarriagesAndDeathsFrom',
      },
      {
        name: 'WieWasWie',
        url: 'https://www.wiewaswie.nl',
        holds: 'archives.civilRecordsAndChurchBooks',
      },
    ],
  },
  {
    name: 'archives.belgium',
    placeNames: ['belgium', 'belgie', 'belgique', 'belgien'],
    archives: [
      {
        name: 'State Archives of Belgium',
        url: 'https://agatha.arch.be/en/',
        holds: 'archives.churchBooksAndCivilRecords',
      },
    ],
  },
  {
    name: 'archives.france',
    placeNames: ['france', 'frankrig', 'frankreich'],
    archives: [
      {
        name: 'FranceArchives',
        url: 'https://francearchives.gouv.fr',
        holds: 'archives.wayToChurchAndCivil',
      },
    ],
  },
  {
    name: 'archives.italy',
    placeNames: ['italy', 'italia', 'italien'],
    archives: [
      {
        name: 'Antenati',
        url: 'https://antenati.cultura.gov.it',
        holds: 'archives.civilRecordsFromStateArchives',
      },
    ],
  },
  {
    name: 'archives.poland',
    placeNames: ['poland', 'polska', 'polen'],
    archives: [
      {
        name: 'Geneteka',
        url: 'https://geneteka.genealodzy.pl',
        holds: 'archives.indexOfParishAndCivil',
      },
    ],
  },
  {
    name: 'archives.englandAndWales',
    placeNames: [
      'england',
      'eng',
      'wales',
      'united kingdom',
      'uk',
      'great britain',
      'storbritannien',
    ],
    regions: englishAndWelshCounties,
    archives: [
      {
        name: 'FreeBMD',
        url: 'https://www.freebmd.org.uk',
        holds: 'archives.birthsMarriagesAndDeathsFrom1837',
      },
      {
        name: 'FreeREG',
        url: 'https://www.freereg.org.uk',
        holds: 'archives.baptismsMarriagesAndBurialsFrom',
      },
      {
        name: 'FreeCEN',
        url: 'https://www.freecen.org.uk',
        holds: 'archives.censusesFrom1800s',
      },
    ],
  },
  {
    name: 'archives.ireland',
    placeNames: ['ireland', 'eire', 'irland'],
    regions: irishCounties,
    archives: [
      {
        name: 'IrishGenealogy.ie',
        url: 'https://www.irishgenealogy.ie',
        holds: 'archives.civilRecordsAndChurchRecords',
      },
      {
        name: 'National Archives of Ireland',
        url: 'https://nationalarchives.ie',
        holds: 'archives.censusesOf1901And1911',
      },
    ],
  },
  {
    name: 'archives.unitedStates',
    placeNames: ['united states', 'usa', 'u.s.a.', 'united states of america', 'us'],
    regions: americanStates,
    regionCodes: americanStateCodes,
    archives: [
      {
        name: 'National Archives',
        url: 'https://www.archives.gov/research/genealogy',
        holds: 'archives.whereToFindCensusesMilitary',
      },
      {
        name: 'Statue of Liberty and Ellis Island',
        url: 'https://www.statueofliberty.org/arrival-search/',
        holds: 'archives.passengersWhoArrivedInNew',
      },
      {
        name: 'Chronicling America',
        url: 'https://www.loc.gov/collections/chronicling-america/',
        holds: 'archives.oldNewspapersWithObituariesAnd',
      },
    ],
  },
  {
    name: 'archives.canada',
    placeNames: ['canada'],
    regions: canadianProvinces,
    archives: [
      {
        name: 'Library and Archives Canada',
        url: 'https://library-archives.canada.ca',
        holds: 'archives.censusesImmigrationAndMilitaryRecords',
      },
    ],
  },
  {
    name: 'archives.australia',
    placeNames: ['australia', 'australien'],
    regions: australianStates,
    archives: [
      {
        name: 'Trove',
        url: 'https://trove.nla.gov.au',
        holds: 'archives.newspapersWithFamilyNoticesAnd',
      },
    ],
  },
  {
    name: 'archives.newZealand',
    placeNames: ['new zealand'],
    archives: [
      {
        name: 'Papers Past',
        url: 'https://paperspast.natlib.govt.nz',
        holds: 'archives.newspapersWithFamilyNoticesAnd',
      },
    ],
  },
];
