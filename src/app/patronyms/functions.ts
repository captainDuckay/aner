import { Person } from '../family-tree/models';
import {
  firstYearOfFixedNames,
  namesEndingInS,
  otherFatherNames,
  shortenedNames,
  shortenedSwedishNames,
  shortestSureName,
} from './constants';

const daughterPattern = /^(\p{L}{2,}?)(?:datter|dotter|dtr\.?)$/iu;
const swedishPattern = /(?:dotter|son)$/i;
// Davidsson was the son of a David. Davidson is an English surname.
const sonPattern = /^(\p{L}+?)(?:sen|søn|(?<=s)son)$/iu;

const capitalise = (word: string): string =>
  word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

const withoutGenitive = (stem: string): string =>
  stem.endsWith('s') && !namesEndingInS.has(stem) ? stem.slice(0, -1) : stem;

const lengthen = (stem: string, surname: string): string | undefined =>
  (swedishPattern.test(surname) ? shortenedSwedishNames : shortenedNames)[stem];

const isKnownName = (name: string | undefined): name is string =>
  name !== undefined && (namesEndingInS.has(name) || otherFatherNames.has(name));

const findKnownName = (stem: string, surname: string): string | undefined => {
  const name = withoutGenitive(stem);
  return [`${stem}s`, stem, lengthen(stem, surname), lengthen(name, surname), name].find(
    isKnownName,
  );
};

const findDaughtersFather = (stem: string, surname: string): string | undefined => {
  const name = withoutGenitive(stem);
  const known = [stem, lengthen(stem, surname), lengthen(name, surname), name].find(isKnownName);
  return known ?? (name.length >= shortestSureName ? name : undefined);
};

// A woman with a name in -sen has it from her husband.
export const findFathersName = ({ surname, birth, sex }: Person): string | undefined => {
  const lastName = surname.split(/\s+/).at(-1) ?? '';
  const [, daughterOf] = daughterPattern.exec(lastName) ?? [];
  if (daughterOf) return findDaughtersFather(capitalise(daughterOf), lastName);
  const [, sonOf] = sex === 'female' ? [] : (sonPattern.exec(lastName) ?? []);
  const born = birth?.date?.year;
  return sonOf && born !== undefined && born < firstYearOfFixedNames
    ? findKnownName(capitalise(sonOf), lastName)
    : undefined;
};
