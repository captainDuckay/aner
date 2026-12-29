import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { findFamilyPlaces, findHomeCountry } from '../family-places/functions';
import { createPlaceFinder } from '../gazetteer/functions';
import { Gazetteer } from '../gazetteer/models';
import { parseRecords } from '../gedcom/functions';
import { createRelationFinder } from '../kinship/functions';
import { tellLife } from '../life-story/functions';
import { drawLifelines } from '../lifelines/functions';
import { findNextSteps, readDismissedSteps } from '../next-steps/functions';
import { findOtherName } from '../person-search/functions';
import { findSeparateFamilies } from '../start-person/functions';
import { listRelatives } from '../relatives/functions';
import { mapFolder } from '../world-map/constants';
import { examples } from './constants';

const translatedTags = [
  'PLAC',
  'PAGE',
  'OCCU',
  'NOTE',
  'CONT',
  'TITL',
  'EDUC',
  'CAUS',
  'TYPE',
  'RELA',
  'DSCR',
];

const read = (name: string): string => readFileSync(`public/examples/${name}`, 'utf8');

const readShape = (name: string): readonly string[] =>
  read(name)
    .replace('Mandalorianeren', 'The Mandalorian')
    .split('\n')
    .map((line) => {
      const tag = translatedTags.find((name) => line.includes(` ${name} `));
      return tag ? line.slice(0, line.indexOf(tag) + tag.length) : line;
    });

describe('the example families in files', () => {
  it.each(Object.values(examples).filter(({ isMadeHere }) => !isMadeHere))(
    'are the same in every language',
    ({ fileNames }) => {
      expect(readShape(fileNames.da)).toEqual(readShape(fileNames.en));
    },
  );
});

describe('a family from a story', () => {
  const records = parseRecords(read(examples.skywalker.fileNames.en));
  const tree = buildFamilyTree(records);
  const named = (name: string): Person => {
    const person = [...tree.people.values()].find((candidate) => candidate.name === name);
    if (!person) throw new Error(`No person ${name}`);
    return person;
  };
  const anakin = named('Anakin Skywalker');
  const groupsOf = (person: Person): Readonly<Record<string, readonly string[]>> =>
    Object.fromEntries(
      listRelatives(tree, person).map(({ title, people }) => [
        title,
        people.map((relative) => `${relative.role ?? ''} ${relative.person.name}`.trim()),
      ]),
    );

  it('counts years from another day than ours', () => {
    expect(anakin.lifespan).toBe('41 BBY – 4 ABY');
    expect(tellLife(tree, anakin)).toContain('He died in 4 ABY');
    expect(tellLife(tree, anakin)).toContain('at the age of about 45');
  });

  it('has a stepbrother, and children who grew up elsewhere', () => {
    const relationOf = createRelationFinder(tree, anakin);
    expect(
      ['Owen Lars', 'Luke Skywalker', 'Ben Solo'].map((name) => relationOf(named(name))),
    ).toEqual(['Stepbrother', 'Son', 'Grandson']);
    expect(Object.values(groupsOf(anakin)).flat().join()).toContain('Owen Lars');
  });

  it('tells who taught whom, seen from both sides', () => {
    expect(Object.values(groupsOf(anakin)).flat()).toContain('Jedi master Obi-Wan Kenobi');
    expect(Object.values(groupsOf(named('Obi-Wan Kenobi'))).flat()).toContain(
      'Jedi master for Anakin Skywalker',
    );
  });

  it('says why a search for another name finds somebody', () => {
    expect(findOtherName(anakin, ['vader'])).toBe('Darth Vader (Sith name)');
    expect(findOtherName(anakin, ['anakin'])).toBeUndefined();
  });

  it('has a lifeline that begins before year 0', () => {
    const chart = drawLifelines(tree, anakin, 2026);
    expect([chart.era, chart.firstYear, chart.lastYear]).toEqual(['galactic', -75, 25]);
  });

  it('is several families, and each can be the one to start from', () => {
    const { families, alone } = findSeparateFamilies(tree, anakin.id);
    expect(
      families.map(({ name, peopleCount, choices }) => [
        name,
        peopleCount,
        choices.map(({ person }) => person.givenName),
      ]),
    ).toEqual([
      ['Skywalker', 18, ['Anakin', 'Ben', 'Shmi']],
      ['Palpatine', 4, ['Sheev', 'Rey']],
      ['Fett', 4, ['Boba', 'Jango', 'Rex']],
      ['Chewbacca', 3, ['Chewbacca', 'Lumpawaroo']],
      ['Djarin', 2, ['Grogu', 'Din']],
    ]);
    const afterRey = findSeparateFamilies(tree, named('Rey Skywalker').id).families;
    expect(afterRey.map(({ name }) => name)).toEqual(families.map(({ name }) => name));
    expect(afterRey[0].choices[0].person).toBe(anakin);
    expect(families[0].choices[0]).toMatchObject({ ancestorCount: 1, descendantCount: 3 });
    expect(alone.map(({ name }) => name)).toContain('Obi-Wan Kenobi');
  });

  it('is nowhere on Earth', () => {
    const finder = createPlaceFinder(
      JSON.parse(readFileSync(`public/${mapFolder}/places.json`, 'utf8')) as Gazetteer,
    );
    const everyone = [...tree.people.values()].map((person) => ({ person, line: undefined }));
    const places = findFamilyPlaces(everyone, finder, findHomeCountry(tree, finder));
    expect(places.length).toBeGreaterThan(10);
    expect(places.filter(({ point, country }) => point ?? country)).toEqual([]);
  });

  it('sends nobody to look for a baptism on Tatooine', () => {
    const steps = findNextSteps(tree, anakin, readDismissedSteps(records), new Set());
    expect(steps.map(({ title, reason }) => `${title} ${reason}`.trim())).toEqual([
      'Who was the father of Anakin Skywalker? Shmi Skywalker is known.',
      'Who were the parents of Shmi Skywalker?',
    ]);
  });
});
