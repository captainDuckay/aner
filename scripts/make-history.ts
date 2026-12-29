import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { historyFolder } from '../src/app/place-history/constants.ts';
import type { Parish, PlaceHistory } from '../src/app/place-history/models.ts';
import { project } from '../src/app/projection/functions.ts';
import { worldWidth } from '../src/app/world-map/constants.ts';
import { askWikidata, download, readLines, save } from './downloads.ts';
import { createTrapReader } from './trap.ts';
import type { TrapReader } from './trap.ts';

const output = join(import.meta.dirname, '../public', historyFolder);
const internetArchive = 'https://archive.org/download';
const thirdEdition = 'wd:Q80437693';
const fifthEdition = 'wd:Q126878023';

const volumes: Readonly<Record<string, readonly string[]>> = {
  2: ['kongerigetdanmar02trap'],
  3: ['kongerigetdanmar03trap'],
  4: ['kongerigetdanmar41trap', 'kongerigetdanmar42trap'],
  5: ['kongerigetdanmar05trap'],
};

const countriesWithStations: Readonly<Record<string, string>> = {
  DK: 'Q35',
  NO: 'Q20',
  SE: 'Q34',
  FI: 'Q33',
  IE: 'Q27',
  GB: 'Q145',
  DE: 'Q183',
  NL: 'Q55',
  BE: 'Q31',
  AT: 'Q40',
  PL: 'Q36',
  CH: 'Q39',
  CZ: 'Q213',
  FR: 'Q142',
  US: 'Q30',
  CA: 'Q16',
};
const labelLanguages: Readonly<Record<string, string>> = {
  DK: 'da',
  NO: 'nb',
  SE: 'sv',
  FI: 'fi',
  DE: 'de',
  AT: 'de',
  CH: 'de',
  NL: 'nl',
  BE: 'nl',
  FR: 'fr',
  PL: 'pl',
  CZ: 'cs',
};
const wordsForStation =
  / (?:(?:railway |train )?station|stasjon|rautatieasema|järnvägsstation|centralstation|trinbræt|stoppested|holdeplads|holdeplass|halt|bahnhof|bf)$/i;
const firstYearOfRailways = 1825;
const lastYearOfInterest = 1950;
const reachOfStation = 12;

interface Row {
  readonly [column: string]: string;
}

const readRows = (file: string): readonly Row[] => {
  const [header = '', ...lines] = readLines(file);
  const names = header.trim().split(',');
  return lines.map((line) => {
    const cells = [...line.trim().matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(
      ([, quoted, plain]) => quoted?.replaceAll('""', '"') ?? plain ?? '',
    );
    return Object.fromEntries(names.map((name, index) => [name, cells[index] ?? '']));
  });
};

const readPoint = (text: string): { readonly x: number; readonly y: number } | undefined => {
  const [, longitude, latitude] = /Point\((\S+) (\S+)\)/.exec(text) ?? [];
  if (!longitude || !latitude) return undefined;
  const { x, y } = project(Number(longitude), Number(latitude), worldWidth);
  return { x: Math.round(x), y: Math.round(y) };
};

const pageOnRuneberg = (url: string): string | undefined =>
  /runeberg\.org\/trap\/(3-\d\/\d+)\.html/.exec(url)?.[1];

const withoutKind = (label: string): string => label.replace(/ (?:Dom|Land|Slots)?sogn$/i, '');

const fetchReaders = async (): Promise<ReadonlyMap<string, TrapReader>> =>
  new Map(
    await Promise.all(
      Object.entries(volumes).map(async ([volume, items]) => {
        const files = await Promise.all(
          items.map((item) =>
            download(`${item}.txt`, `${internetArchive}/${item}/${item}_djvu.txt`),
          ),
        );
        const text = files.map((file) => readFileSync(file, 'utf8')).join('\n');
        return [volume, createTrapReader(text)] as const;
      }),
    ),
  );

// Two places with exactly the same figures means that one was read in the entry of the other.
const withoutBorrowed = (places: readonly Parish[]): readonly Parish[] => {
  const seen = new Map<string, number>();
  const figuresOf = ({ people }: Parish): string => JSON.stringify(people ?? '');
  for (const place of places) seen.set(figuresOf(place), (seen.get(figuresOf(place)) ?? 0) + 1);
  return places.map((place) =>
    place.people && (seen.get(figuresOf(place)) ?? 0) > 1
      ? { name: place.name, x: place.x, y: place.y, page: place.page, laterPage: place.laterPage }
      : place,
  );
};

const makeDanishParishes = async (): Promise<readonly Parish[]> => {
  const [readers, parishFile, townFile] = await Promise.all([
    fetchReaders(),
    askWikidata(
      'trap-parishes',
      `SELECT ?p ?label ?point ?volume ?page ?url ?later WHERE { ?p wdt:P2290 ?code ; wdt:P625 ?point ; rdfs:label ?label ; p:P1343 ?s . ?s ps:P1343 ${thirdEdition} ; pq:P478 ?volume ; pq:P304 ?page ; pq:P2699 ?url . OPTIONAL { ?p p:P1343 ?t . ?t ps:P1343 ${fifthEdition} ; pq:P2699 ?later } FILTER(LANG(?label)="da") }`,
    ),
    askWikidata(
      'trap-towns',
      `SELECT ?p ?label ?point ?volume ?page ?url WHERE { VALUES ?kind { wd:Q3957 wd:Q515 wd:Q1549591 wd:Q12304704 wd:Q532 wd:Q21672098 } ?p wdt:P31 ?kind ; wdt:P625 ?point ; rdfs:label ?label ; p:P1343 ?s . ?s ps:P1343 ${thirdEdition} ; pq:P478 ?volume ; pq:P304 ?page ; pq:P2699 ?url . FILTER(LANG(?label)="da") }`,
    ),
  ]);
  const unique = (rows: readonly Row[]): readonly Row[] => [
    ...new Map(rows.map((row) => [row['p'], row])).values(),
  ];
  const towns = unique(readRows(townFile));
  const townPages = towns.map(({ volume, page }) => ({ volume, page: Number(page) }));

  const place = (row: Row, isTown: boolean): readonly Parish[] => {
    const point = readPoint(row['point'] ?? '');
    const page = pageOnRuneberg(row['url'] ?? '');
    if (!point || !page) return [];
    const reader = readers.get(row['volume'] ?? '');
    const number = Number(row['page']);
    const name = isTown ? (row['label'] ?? '') : withoutKind(row['label'] ?? '');
    const nextTown = Math.min(
      ...townPages
        .filter((other) => other.volume === row['volume'] && other.page > number)
        .map((other) => other.page),
    );
    const facts = isTown
      ? reader?.readTown(number, nextTown)
      : reader?.readParish({ name, page: number });
    if (isTown && !facts?.people) return [];
    const laterPage = /trap5\.lex\.dk\/sogn\/([\w-]+)/.exec(row['later'] ?? '')?.[1];
    return [{ name, ...point, ...(isTown && { isTown }), page, laterPage, ...facts }];
  };

  const found = withoutBorrowed([
    ...towns.flatMap((row) => place(row, true)),
    ...unique(readRows(parishFile)).flatMap((row) => place(row, false)),
  ]);
  const count = (key: keyof Parish): number => found.filter((parish) => parish[key]).length;
  console.log(
    `${found.length} Danish places, ${count('isTown')} of them towns: ${count('people')} with people, ${count('work')} with work, ${count('animals')} with animals, ${count('sights')} with sights`,
  );
  return found;
};

interface Station {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly year: number;
}

const withoutStation = (name: string): string =>
  name.replace(/ \([^)]*\)$/, '').replace(wordsForStation, '');

const fetchStations = async (country: string, item: string): Promise<readonly Station[]> => {
  const languages = [labelLanguages[country], 'en'].filter(Boolean).join(',');
  const file = await askWikidata(
    `stations-${country}`,
    `SELECT ?i ?iLabel ?point ?date WHERE { ?i wdt:P17 wd:${item} ; wdt:P1619 ?date ; wdt:P625 ?point ; wdt:P31/wdt:P279* wd:Q55488 . FILTER(YEAR(?date) < ${lastYearOfInterest}) SERVICE wikibase:label { bd:serviceParam wikibase:language "${languages},mul". } }`,
  );
  return readRows(file).flatMap(({ iLabel: name = '', point = '', date = '' }) => {
    const position = readPoint(point);
    const year = Number(date.slice(0, 4));
    return position && year >= firstYearOfRailways && !/^Q\d+$/.test(name) && !/[|;]/.test(name)
      ? [{ name: withoutStation(name), ...position, year }]
      : [];
  });
};

// Only the first train to a place is part of its story, so later stations nearby are left out.
const keepFirst = (stations: readonly Station[]): readonly Station[] => {
  const cells = new Map<string, Station[]>();
  const cellOf = (value: number): number => Math.floor(value / reachOfStation);
  const kept: Station[] = [];
  for (const station of [...stations].sort((first, second) => first.year - second.year)) {
    const [column, row] = [cellOf(station.x), cellOf(station.y)];
    const near = [-1, 0, 1].flatMap((left) =>
      [-1, 0, 1].flatMap((top) => cells.get(`${column + left} ${row + top}`) ?? []),
    );
    if (near.some(({ x, y }) => Math.hypot(x - station.x, y - station.y) < reachOfStation))
      continue;
    kept.push(station);
    cells.set(`${column} ${row}`, [...(cells.get(`${column} ${row}`) ?? []), station]);
  }
  return kept;
};

const makeStations = async (): Promise<string> => {
  const all = await Promise.all(
    Object.entries(countriesWithStations).map(([country, item]) => fetchStations(country, item)),
  );
  const kept = keepFirst(all.flat());
  console.log(`${kept.length} stations of ${all.flat().length}`);
  return kept.map(({ name, x, y, year }) => `${name} ${x} ${y} ${year}`).join('|');
};

mkdirSync(output, { recursive: true });
const [parishes, stations] = await Promise.all([makeDanishParishes(), makeStations()]);
const history: PlaceHistory = { parishes, stations };
save(join(output, 'places.json'), JSON.stringify(history));
