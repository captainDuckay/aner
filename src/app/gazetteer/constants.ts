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
  'united states of america': 'US',
  uk: 'GB',
  'great britain': 'GB',
  england: 'GB',
  scotland: 'GB',
  skotland: 'GB',
  wales: 'GB',
  'northern ireland': 'GB',
  nordirland: 'GB',
  eire: 'IE',
  noreg: 'NO',
  holland: 'NL',
  bohemia: 'CZ',
  bohmen: 'CZ',
};

// Words that describe what is there. The rest of the name is still the name.
export const describingWords: ReadonlySet<string> = new Set(
  [
    'n s v k o nv sv no so c h by city town village parish',
    'kirke kirken domkirke kloster kirkegard kirkegarden landsogn domsogn slotssogn kobstad',
    'sygehus sygehuset amtssygehus hospital hospitalet radhus radhuset slot station',
    'church cathedral abbey chapel cemetery churchyard infirmary castle',
    'kyrka kyrkogard stad domkyrka lasarett kirche friedhof stadt',
  ].flatMap((words) => words.split(' ')),
);
export const shortestDistinctName = 7;

// Settlers named their towns after places at home, so a name alone says little there.
export const countriesOfSettlers: ReadonlySet<string> = new Set(['US', 'CA', 'AU', 'NZ', 'ZA']);

export const reachOfTown = 200;
export const spareReach = 60;
