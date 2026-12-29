import { Point } from '../pan-zoom/models';
import { placeKey } from '../text/functions';
import {
  countriesOfSettlers,
  countryNameLanguages,
  describingWords,
  otherCountryNames,
  reachOfTown,
  shortestDistinctName,
  spareReach,
} from './constants';
import { Area, CountryNames, FoundPlace, Gazetteer, PlaceFinder } from './models';

interface PlacePart {
  readonly text: string;
  readonly key: string;
}

interface NamedPart {
  readonly text: string;
  readonly isShortened: boolean;
  readonly towns: readonly Area[];
  readonly regions: readonly Area[];
}

const readTowns = (numbers: readonly number[]): readonly Area[] =>
  numbers.flatMap((x, index) =>
    index % 2 === 0 ? [{ x, y: numbers[index + 1], reach: reachOfTown }] : [],
  );

const readRegions = (numbers: readonly number[]): readonly Area[] =>
  numbers.flatMap((x, index) =>
    index % 3 === 0 ? [{ x, y: numbers[index + 1], reach: numbers[index + 2] + spareReach }] : [],
  );

const entryPattern = /^(.+?)((?: \d+){2,})$/;

const readNames = (
  text: string,
  read: (numbers: readonly number[]) => readonly Area[],
): ReadonlyMap<string, readonly Area[]> =>
  new Map(
    text.split('|').flatMap((entry) => {
      const [, name = '', numbers = ''] = entryPattern.exec(entry) ?? [];
      return name ? [[name, read(numbers.trim().split(' ').map(Number))] as const] : [];
    }),
  );

const nameCountries = (codes: readonly string[]): ReadonlyMap<string, string> => {
  const names = new Map(Object.entries(otherCountryNames));
  for (const language of countryNameLanguages) {
    const inLanguage = new Intl.DisplayNames([language], { type: 'region', fallback: 'none' });
    for (const code of codes) {
      const name = placeKey(inLanguage.of(code) ?? '');
      if (name && !names.has(name)) names.set(name, code);
    }
  }
  return names;
};

export const distanceBetween = (one: Point, other: Point): number =>
  Math.hypot(one.x - other.x, one.y - other.y);

export const nearestTo = (point: Point, points: readonly Point[]): number =>
  Math.min(...points.map((other) => distanceBetween(point, other)));

const isWithin = (point: Point, areas: readonly Area[]): boolean =>
  areas.some((area) => distanceBetween(point, area) <= area.reach);

// Older programs wrote "Of, Skagen" when somebody was from Skagen but maybe not born there.
export const withoutDoubt = (place: string): string =>
  place.replace(/^(?:of|near|prob(?:ably)?|poss(?:ibly)?|perhaps|maybe)\b[.,\s]+(?=\S)/i, '');

const splitPlace = (place: string): readonly PlacePart[] =>
  withoutDoubt(place)
    .split(/[,;()]| i | in | - /)
    .map((part) => part.replace(/\b\d{4,5}\b/g, ' ').trim())
    .map((text) => ({ text, key: placeKey(text) }))
    .filter(({ key }) => key);

const withoutGenitive = (key: string): string => key.replace(/s$/, '');

// "Ribe Domkirke", "København S" and "Kamstrup Roskilde" all hold a name that can be found.
const shorterKeys = (text: string): readonly string[] => {
  const words = text.split(/\s+/);
  const places = words.slice(1).map((_, index) => index + 1);
  const cuts = [
    ...places.map((place) => ({ kept: words.slice(place), left: words.slice(0, place) })),
    ...places
      .toReversed()
      .map((place) => ({ kept: words.slice(0, place), left: words.slice(place) })),
  ];
  return cuts
    .filter(({ kept }) => /^\p{Lu}/u.test(kept[0]))
    .map(({ kept, left }) => ({
      key: placeKey(kept.join(' ')),
      isDescribed: left.every((word) => describingWords.has(placeKey(word))),
    }))
    .filter(({ key, isDescribed }) => key && (isDescribed || key.length >= shortestDistinctName))
    .sort((first, second) => Number(second.isDescribed) - Number(first.isDescribed))
    .flatMap(({ key }) => [key, withoutGenitive(key)]);
};

const hasName = ({ towns, regions }: CountryNames, key: string): boolean =>
  towns.has(key) || regions.has(key);

const findPart = (names: CountryNames, { text, key }: PlacePart): NamedPart => {
  const known =
    [key, withoutGenitive(key), ...shorterKeys(text)].find((name) => hasName(names, name)) ?? key;
  return {
    text,
    isShortened: known.length < key.length - 1,
    towns: names.towns.get(known) ?? [],
    regions: names.regions.get(known) ?? [],
  };
};

const isKnown = ({ towns, regions }: NamedPart): boolean => towns.length + regions.length > 0;

const findInCountry = (
  names: CountryNames,
  parts: readonly PlacePart[],
  country: string,
): FoundPlace | undefined => {
  const known = parts.map((part) => findPart(names, part));
  for (const [index, part] of known.entries()) {
    const surroundings = known
      .slice(index + 1)
      .filter(isKnown)
      .map(({ towns, regions }) => [...regions, ...towns]);
    const points = part.towns.length > 0 ? part.towns : part.regions;
    const ranked = points
      .filter(
        (point) =>
          surroundings.length === 0 || surroundings.some((areas) => isWithin(point, areas)),
      )
      .map((point) => ({
        point,
        distance: surroundings.reduce((sum, areas) => sum + nearestTo(point, areas), 0),
      }))
      .sort((first, second) => first.distance - second.distance);
    if (ranked.length === 0) continue;
    return {
      x: ranked[0].point.x,
      y: ranked[0].point.y,
      country,
      name: part.text,
      isRegion: part.towns.length === 0,
      isRough: index > 0 || part.isShortened || part.towns.length === 0,
      isCertain: ranked.length === 1 || surroundings.length > 0,
      others: ranked.slice(1).map(({ point }) => point),
    };
  }
  return undefined;
};

export const createPlaceFinder = (gazetteer: Gazetteer): PlaceFinder => {
  const codes = Object.keys(gazetteer.countries);
  const countries = nameCountries(codes);
  const famous = new Map(Object.entries(gazetteer.famous));
  const read = new Map<string, CountryNames>();

  const namesIn = (country: string): CountryNames => {
    const [towns, regions] = gazetteer.countries[country] ?? ['', ''];
    const names = read.get(country) ?? {
      towns: readNames(towns, readTowns),
      regions: readNames(regions, readRegions),
    };
    read.set(country, names);
    return names;
  };

  const countKnown = (parts: readonly PlacePart[], country: string): number =>
    parts.filter(({ key }) => hasName(namesIn(country), key)).length;

  const countryOfFame = (key: string, home: string | undefined): string | undefined => {
    const [country, ...others] = famous.get(key)?.split(' ') ?? [];
    return home && others.includes(home) ? home : country;
  };

  // Plains, Georgia is in the state and not in the country.
  const countryOf = (place: string): string | undefined => {
    const parts = splitPlace(place);
    const name = parts.at(-1)?.key ?? '';
    const country = countries.get(name);
    if (!country || (countryOfFame(name, undefined) ?? country) === country) return country;
    return countKnown(parts.slice(0, -1), country) > 0 ? country : undefined;
  };

  // A name on its own is only trusted abroad when one country in the world has it, or when it
  // is a city everyone knows.
  const guessCountry = (
    parts: readonly PlacePart[],
    home: string | undefined,
  ): string | undefined => {
    if (parts.length === 1) {
      const country = countryOfFame(parts[0].key, home);
      if (country) return country;
    }
    if (home && countKnown(parts, home) === parts.length) return home;
    const counts = codes
      .map((country) => ({ country, known: countKnown(parts, country) }))
      .filter(({ known }) => known > 0)
      .sort((first, second) => second.known - first.known);
    const best = counts.filter(({ known }) => known === counts[0].known);
    if (best.length === 1) {
      const [{ country, known }] = best;
      const isTelling =
        !countriesOfSettlers.has(country) && hasName(namesIn(country), parts[0].key);
      if (known > 1 || isTelling) return country;
    }
    const known = parts
      .toReversed()
      .map(({ key }) => countryOfFame(key, home))
      .find((country) => best.some((candidate) => candidate.country === country));
    if (known) return known;
    return home && parts.some((part) => isKnown(findPart(namesIn(home), part))) ? home : undefined;
  };

  const find = (place: string, home: string | undefined): FoundPlace | undefined => {
    const named = countryOf(place);
    const parts = splitPlace(place);
    const inside = named ? parts.slice(0, -1) : parts;
    const country = named ?? guessCountry(inside, home);
    return country && inside.length > 0
      ? findInCountry(namesIn(country), inside, country)
      : undefined;
  };

  return { countryOf, find };
};
