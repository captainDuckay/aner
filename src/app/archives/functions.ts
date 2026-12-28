import { FamilyTree, Person } from '../family-tree/models';
import { normaliseForSearch } from '../text/functions';
import { countries } from './constants';
import { Country } from './models';

const countriesByName = new Map(
  countries.flatMap((country) =>
    country.placeNames.map((name) => [normaliseForSearch(name), country] as const),
  ),
);
const countriesWithRegions = countries.filter(({ regionEnding }) => regionEnding);

export const countryOfPlace = (place: string): Country | undefined => {
  const parts = normaliseForSearch(place)
    .split(',')
    .map((part) => part.trim())
    .reverse();
  for (const part of parts) {
    const country =
      countriesByName.get(part) ??
      countriesWithRegions.find(({ regionEnding = '' }) => part.endsWith(regionEnding));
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
