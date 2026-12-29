import { FamilyTree, Person } from '../family-tree/models';
import { normaliseForSearch, placeKey } from '../text/functions';
import { countries } from './constants';
import { Country } from './models';

const byName = (
  namesOf: (country: Country) => readonly string[] | undefined,
): ReadonlyMap<string, Country> =>
  new Map(
    countries.flatMap((country) =>
      (namesOf(country) ?? []).map((name) => [normaliseForSearch(name), country] as const),
    ),
  );

const countriesByName = byName(({ placeNames }) => placeNames);
const countriesByRegion = byName(({ regions }) => regions);
const countriesWithRegions = countries.filter(({ regionEnding }) => regionEnding);
const countryWithCode = (code: string): Country | undefined =>
  countries.find(({ regionCodes }) => regionCodes?.includes(code));

export const countryOfPlace = (place: string): Country | undefined => {
  const parts = place.split(',').map((part) => part.trim());
  for (const part of parts.toReversed()) {
    const name = normaliseForSearch(part);
    const country =
      countriesByName.get(name) ??
      countriesByRegion.get(placeKey(part)) ??
      countriesWithRegions.find(({ regionEnding = '' }) => name.endsWith(regionEnding)) ??
      (parts.length > 1 ? countryWithCode(part) : undefined);
    if (country) return country;
  }
  return undefined;
};

const placesOf = (person: Person): readonly string[] =>
  [person.birth, person.death, ...person.events].flatMap((event) => event?.place || []);

export const countryOfPerson = (person: Person): Country | undefined =>
  placesOf(person)
    .map(countryOfPlace)
    .find((country) => country !== undefined);

export const mostCommonCountry = (tree: FamilyTree): Country | undefined => {
  const counts = new Map<Country, number>();
  for (const person of tree.people.values()) {
    const country = countryOfPerson(person);
    if (country) counts.set(country, (counts.get(country) ?? 0) + 1);
  }
  return [...counts].sort(([, a], [, b]) => b - a)[0]?.[0];
};
