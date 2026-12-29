import { Person } from '../family-tree/models';
import {
  firstYearOfFixedNames,
  namesEndingInS,
  otherFatherNames,
  shortenedNames,
} from './constants';

const daughterPattern = /^(\p{L}{2,}?)(?:datter|dotter|dóttir)$/iu;
const sonPattern = /^(\p{L}+?)(?:sen|søn|son)$/iu;

const capitalise = (word: string): string =>
  word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

const withoutGenitive = (stem: string): string =>
  stem.endsWith('s') && !namesEndingInS.has(stem) ? stem.slice(0, -1) : stem;

const findKnownName = (stem: string): string | undefined => {
  const possible = [`${stem}s`, stem, shortenedNames[stem], withoutGenitive(stem)];
  return possible.find(
    (name) => name !== undefined && (namesEndingInS.has(name) || otherFatherNames.has(name)),
  );
};

// A woman with a name in -sen has it from her husband.
export const findFathersName = ({ surname, birth, sex }: Person): string | undefined => {
  const lastName = surname.split(/\s+/).at(-1) ?? '';
  const [, daughterOf] = daughterPattern.exec(lastName) ?? [];
  if (daughterOf) return withoutGenitive(capitalise(daughterOf));
  const [, sonOf] = sex === 'female' ? [] : (sonPattern.exec(lastName) ?? []);
  const born = birth?.date?.year;
  return sonOf && born !== undefined && born < firstYearOfFixedNames
    ? findKnownName(capitalise(sonOf))
    : undefined;
};
