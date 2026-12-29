import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree, parentsOf } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { writeGedcom } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { ancestorsOf, createRelationFinder, describeParentsKinship } from '../kinship/functions';
import { tellLife } from '../life-story/functions';
import { measureProgress } from '../next-steps/functions';
import { mostCards } from '../tree-layout/constants';
import { drawChart, generationsThatFit } from '../tree-layout/functions';
import { peopleCount } from './constants';
import { writeLargeExample } from './functions';

const records = writeLargeExample('en');
const tree = buildFamilyTree(records);
const personNamed = (name: string): Person => {
  const person = [...tree.people.values()].find((candidate) => candidate.name === name);
  if (!person) throw new Error(`No person ${name}`);
  return person;
};
const start = personNamed('Anja Signe Ravnsmark');

const shapeOf = ({ id, tag, children }: GedcomRecord): string =>
  `${id ?? ''} ${tag} ${children.map(shapeOf).join()}`;

describe('writeLargeExample', () => {
  it('makes the same people every time, in every language', () => {
    expect(tree.people.size).toBe(peopleCount);
    expect(writeGedcom(writeLargeExample('en'))).toBe(writeGedcom(records));
    expect(writeLargeExample('da').map(shapeOf)).toEqual(records.map(shapeOf));
  });

  it('leaves nobody without a parent the file mentions', () => {
    const missing = [...tree.families.values()].flatMap(({ fatherId, motherId, childIds }) =>
      [fatherId, motherId, ...childIds].filter((id) => id && !tree.people.has(id)),
    );
    expect(missing).toEqual([]);
  });
});

describe('a family where cousins married', () => {
  it('says so, in the story and in how people are related', () => {
    expect(describeParentsKinship(tree, start)).toBe('first cousins');
    expect(tellLife(tree, start)).toContain('Her parents were first cousins.');
    const { father, mother } = parentsOf(tree, start);
    expect(father && mother && createRelationFinder(tree, father)(mother)).toBe(
      `1st cousin, partner of ${father?.name}`,
    );
  });

  it('does not count an ancestor who fills two places as one who is missing', () => {
    expect(measureProgress(tree, start)[2]).toMatchObject({ known: 8, people: 6, possible: 8 });
  });

  it('offers only as many generations as the chart can hold', () => {
    const founder = ancestorsOf(tree, start).at(-1)?.person ?? start;
    const generations = generationsThatFit('descendants', tree, founder, 12);
    expect(generations).toBeLessThan(12);
    const { cards } = drawChart('descendants', tree, founder, {
      orientation: 'vertical',
      generations,
      toggledKeys: new Set(),
    });
    expect(cards.length).toBeLessThanOrEqual(mostCards);
    expect(generationsThatFit('ancestors', tree, start, 4)).toBe(4);
  });

  it('marks people who are in the descendants twice, and counts them once', () => {
    const shared = ancestorsOf(tree, start).filter(({ generation }) => generation === 4)[0].person;
    const { cards } = drawChart('descendants', tree, shared, {
      orientation: 'vertical',
      generations: 4,
      toggledKeys: new Set(),
    });
    const ids = cards.flatMap(({ person, role }) =>
      person && role !== 'partner' ? [person.id] : [],
    );
    expect(ids.length).toBeGreaterThan(new Set(ids).size);
    expect(cards.some(({ isRepeated }) => isRepeated)).toBe(true);
  });
});
