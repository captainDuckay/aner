export const countryNameLanguages: readonly string[] = [
  'en',
  'da',
  'nb',
  'sv',
  'de',
  'nl',
  'fr',
  'es',
  'it',
  'pl',
  'fi',
  'is',
];

export const otherCountryNames: Readonly<Record<string, string>> = {
  usa: 'US',
  'u s a': 'US',
  us: 'US',
  'u s': 'US',
  'united states of america': 'US',
  'british colonial america': 'US',
  'british america': 'US',
  uk: 'GB',
  'u k': 'GB',
  'great britain': 'GB',
  england: 'GB',
  eng: 'GB',
  scot: 'GB',
  scotland: 'GB',
  skotland: 'GB',
  wales: 'GB',
  britain: 'GB',
  grossbritannien: 'GB',
  schottland: 'GB',
  engeland: 'GB',
  schotland: 'GB',
  angleterre: 'GB',
  ecosse: 'GB',
  inglaterra: 'GB',
  escocia: 'GB',
  inghilterra: 'GB',
  scozia: 'GB',
  'northern ireland': 'GB',
  nordirland: 'GB',
  eire: 'IE',
  ire: 'IE',
  noreg: 'NO',
  holland: 'NL',
  neth: 'NL',
  germ: 'DE',
  bohemia: 'CZ',
  bohmen: 'CZ',
  boheme: 'CZ',
};

// Words that describe what is there. The rest of the name is still the name.
export const describingWords: ReadonlySet<string> = new Set(
  [
    'n s v k o nv sv no so c h by city town village parish',
    'kirke kirken domkirke kloster kirkegard kirkegarden landsogn domsogn slotssogn kobstad',
    'sygehus sygehuset amtssygehus hospital hospitalet radhus radhuset slot station',
    'church cathedral abbey chapel cemetery churchyard infirmary castle',
    'near norre of at prob probably possibly battle palace manor priory',
    'england eng scotland danmark denmark norge norway sverige sweden tyskland germany usa',
    'kyrka kyrkogard stad domkyrka lasarett kirche friedhof stadt',
  ].flatMap((words) => words.split(' ')),
);
export const shortestDistinctName = 7;

// Settlers named their towns after places at home, so a name alone says little there.
export const countriesOfSettlers: ReadonlySet<string> = new Set(['US', 'CA', 'AU', 'NZ', 'ZA']);

export const reachOfTown = 200;
export const spareReach = 60;
