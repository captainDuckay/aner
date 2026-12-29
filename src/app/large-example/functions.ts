import { monthCodes } from '../dates/constants';
import { createRecord, pointerTo } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { Language } from '../language/types';
import { createHead, createSubmitter, setStartPerson } from '../tree-editing/functions';
import { cities, houseName, parishes, settlements, wordsIn } from './constants';
import { Day, Household, Place, Villager, Words } from './models';
import { populateVillage } from './village';

const generationsCompared = 6;
const firstYearOfCivilRegister = 1970;
const firstYearOfChurchBooks = 1650;
const yearsPerChurchBook = 30;
const pagesPerChurchBook = 240;
const firstYearToStartFrom = 1980;

const places: readonly Place[] = [...parishes, ...cities, ...settlements];

const writeDay = ({ year, month, day }: Day): string => `${day} ${monthCodes[month]} ${year}`;

// Before the church books, people are known from tax lists and gravestones.
const writeBirthDate = ({ born }: Villager): string =>
  born.year < firstYearOfChurchBooks ? `ABT ${born.year}` : writeDay(born);

const namePlace = (index: number, words: Words): string => {
  const { name, region, country } = places[index];
  return [name, region, words.countries[country]].filter(Boolean).join(', ');
};

const sourceIdFor = ({ birthPlace, born }: Villager): string | undefined => {
  if (places[birthPlace].country !== 'denmark') return undefined;
  if (born.year >= firstYearOfCivilRegister) return 'S1';
  return born.year < firstYearOfChurchBooks ? undefined : `S${birthPlace + 2}`;
};

const pageFor = ({ born }: Villager): number => {
  const yearInBook = (born.year - firstYearOfChurchBooks) % yearsPerChurchBook;
  return Math.ceil(
    ((yearInBook + (born.month + 1) / 12) / yearsPerChurchBook) * pagesPerChurchBook,
  );
};

const cite = (person: Villager, words: Words): GedcomRecords => {
  const id = sourceIdFor(person);
  if (!id) return [];
  const page = `${words.baptisms} ${person.born.year}, ${words.page} ${pageFor(person)}`;
  return [createRecord('SOUR', pointerTo(id), id === 'S1' ? [] : [createRecord('PAGE', page)])];
};

const createEvent = (
  tag: string,
  date: string,
  place: number,
  words: Words,
  details: GedcomRecords = [],
): GedcomRecord =>
  createRecord(tag, '', [
    createRecord('DATE', date),
    createRecord('PLAC', namePlace(place, words)),
    ...details,
  ]);

const writePerson = (person: Villager, words: Words, note: string | undefined): GedcomRecord => {
  const { id, given, surname, sex, birthPlace, died, parents, households } = person;
  const { place, emigrated, occupation } = person;
  return createRecord(
    'INDI',
    '',
    [
      createRecord('NAME', `${given} /${surname}/`),
      createRecord('SEX', sex === 'male' ? 'M' : 'F'),
      createEvent('BIRT', writeBirthDate(person), birthPlace, words, cite(person, words)),
      ...(occupation ? [createRecord('OCCU', words.occupations[occupation])] : []),
      ...(emigrated ? [createEvent('EMIG', writeDay(emigrated), birthPlace, words)] : []),
      ...(died ? [createEvent('DEAT', writeDay(died), place, words)] : []),
      ...(note ? [createRecord('NOTE', note)] : []),
      ...(parents ? [createRecord('FAMC', pointerTo(parents.id))] : []),
      ...households.map((household) => createRecord('FAMS', pointerTo(household.id))),
    ],
    id,
  );
};

const writeHousehold = (household: Household, words: Words): GedcomRecord => {
  const { id, father, mother, married, divorced, children } = household;
  return createRecord(
    'FAM',
    '',
    [
      ...(father ? [createRecord('HUSB', pointerTo(father.id))] : []),
      createRecord('WIFE', pointerTo(mother.id)),
      ...children.map((child) => createRecord('CHIL', pointerTo(child.id))),
      ...(married ? [createEvent('MARR', writeDay(married), mother.birthPlace, words)] : []),
      ...(divorced ? [createRecord('DIV', '', [createRecord('DATE', writeDay(divorced))])] : []),
    ],
    id,
  );
};

const writeSources = (words: Words): GedcomRecords => [
  createRecord('SOUR', '', [createRecord('TITL', words.civilRegister)], 'S1'),
  ...[...parishes, ...cities].map(({ name }, index) =>
    createRecord(
      'SOUR',
      '',
      [createRecord('TITL', `${words.churchBook}, ${name}`)],
      `S${index + 2}`,
    ),
  ),
];

// How many of the places in the nearest generations are taken by somebody who is there already.
const countRepeats = (start: Villager): number => {
  let generation: readonly Villager[] = [start];
  let repeats = 0;
  for (let index = 0; index < generationsCompared; index++) {
    generation = generation.flatMap(({ parents }) =>
      parents?.father ? [parents.father, parents.mother] : [],
    );
    repeats += generation.length - new Set(generation).size;
  }
  return repeats;
};

const chooseStart = (people: readonly Villager[]): Villager => {
  const [{ person }] = people
    .filter(
      ({ surname, born, died }) =>
        surname === houseName && born.year >= firstYearToStartFrom && !died,
    )
    .map((person) => ({ person, repeats: countRepeats(person) }))
    .sort((a, b) => b.repeats - a.repeats);
  return person;
};

export const writeLargeExample = (language: Language): GedcomRecords => {
  const words = wordsIn[language];
  const { people, households } = populateVillage();
  const start = chooseStart(people);
  return setStartPerson(
    [
      createHead(new Date()),
      createSubmitter(),
      ...people.map((person) =>
        writePerson(person, words, person === start ? words.introduction : undefined),
      ),
      ...households.map((household) => writeHousehold(household, words)),
      ...writeSources(words),
      createRecord('TRLR'),
    ],
    start.id,
  );
};
