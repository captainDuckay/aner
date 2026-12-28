import { parentsOf, partnersOf, peopleWithIds } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { Sex } from '../family-tree/types';
import { capitalise } from '../text/functions';
import { familyLineLabels, familyLines } from './constants';
import { Ancestor } from './models';
import { FamilyLine, RelationFinder } from './types';

export const lineOf = (path: string): FamilyLine | undefined =>
  familyLines.find((line) => path.startsWith(line));

// A breadth-first walk that visits everyone once. Large trees repeat ancestors so often
// that following every path would never finish.
export const ancestorsOf = (tree: FamilyTree, start: Person): readonly Ancestor[] => {
  const seen = new Set([start.id]);
  const found: Ancestor[] = [
    { key: 'start', person: start, path: '', generation: 0, line: undefined },
  ];
  for (const { person, path } of found) {
    const { father, mother } = parentsOf(tree, person);
    for (const [parent, step] of [
      [father, 'f'],
      [mother, 'm'],
    ] as const) {
      if (!parent || seen.has(parent.id)) continue;
      seen.add(parent.id);
      const parentPath = path + step;
      found.push({
        key: parentPath,
        person: parent,
        path: parentPath,
        generation: parentPath.length,
        line: lineOf(parentPath),
      });
    }
  }
  return found;
};

const bySex = (sex: Sex, male: string, female: string, unknown: string): string =>
  ({ male, female, unknown })[sex];

const greats = (count: number): string => {
  if (count <= 0) return '';
  return count === 1 ? 'great-' : `${count}× great-`;
};

const ordinal = (value: number): string => {
  const suffixes: Readonly<Record<number, string>> = { 1: 'st', 2: 'nd', 3: 'rd' };
  const isTeen = value % 100 >= 11 && value % 100 <= 13;
  return `${value}${(!isTeen && suffixes[value % 10]) || 'th'}`;
};

const describeRemoval = (times: number): string => {
  const words: Readonly<Record<number, string>> = {
    0: '',
    1: ' once removed',
    2: ' twice removed',
  };
  return words[times] ?? ` ${times} times removed`;
};

export const describeAncestor = (sex: Sex, path: string): string => {
  const line = familyLines.find((candidate) => candidate === path);
  if (line) return familyLineLabels[line];
  if (path.length === 1) return bySex(sex, 'Father', 'Mother', 'Parent');
  return capitalise(
    greats(path.length - 2) + bySex(sex, 'grandfather', 'grandmother', 'grandparent'),
  );
};

export const describeGeneration = (generation: number): string => {
  if (generation === 0) return 'Start person';
  if (generation === 1) return 'Parents';
  return capitalise(`${greats(generation - 2)}grandparents`);
};

const describeBloodRelation = (sex: Sex, up: number, down: number): string => {
  if (up === 0) {
    return down === 1
      ? bySex(sex, 'Son', 'Daughter', 'Child')
      : capitalise(greats(down - 2) + bySex(sex, 'grandson', 'granddaughter', 'grandchild'));
  }
  if (up === 1 && down === 1) return bySex(sex, 'Brother', 'Sister', 'Sibling');
  if (up === 1) {
    return capitalise(greats(down - 2) + bySex(sex, 'nephew', 'niece', 'nephew or niece'));
  }
  if (down === 1) {
    return capitalise(greats(up - 2) + bySex(sex, 'uncle', 'aunt', 'uncle or aunt'));
  }
  return `${ordinal(Math.min(up, down) - 1)} cousin${describeRemoval(Math.abs(up - down))}`;
};

interface BloodRelation {
  readonly up: number;
  readonly down: number;
}

const childrenOf = (tree: FamilyTree, person: Person): readonly Person[] =>
  peopleWithIds(
    tree,
    person.partnerFamilyIds.flatMap((id) => tree.families.get(id)?.childIds ?? []),
  );

// Walks down from all ancestors at once, nearest first, so everyone is reached
// through their closest shared ancestor.
const findBloodRelations = (
  tree: FamilyTree,
  ancestors: readonly Ancestor[],
): ReadonlyMap<string, BloodRelation> => {
  const relations = new Map<string, BloodRelation>();
  const queues: { readonly person: Person; readonly relation: BloodRelation }[][] = [];
  const enqueue = (person: Person, relation: BloodRelation) =>
    (queues[relation.up + relation.down] ??= []).push({ person, relation });
  for (const { person, generation } of ancestors) enqueue(person, { up: generation, down: 0 });

  for (let distance = 0; distance < queues.length; distance++) {
    for (const { person, relation } of queues[distance] ?? []) {
      if (relations.has(person.id)) continue;
      relations.set(person.id, relation);
      const next = { up: relation.up, down: relation.down + 1 };
      for (const child of childrenOf(tree, person)) {
        if (!relations.has(child.id)) enqueue(child, next);
      }
    }
  }
  return relations;
};

const isHalfSibling = (start: Person, person: Person, { up, down }: BloodRelation): boolean =>
  up === 1 && down === 1 && start.parentFamilyIds[0] !== person.parentFamilyIds[0];

export const createRelationFinder = (tree: FamilyTree, start: Person): RelationFinder => {
  const ancestors = ancestorsOf(tree, start);
  const paths = new Map(ancestors.map(({ person, path }) => [person.id, path]));
  const relations = findBloodRelations(tree, ancestors);

  return (person) => {
    if (person.id === start.id) return 'Start person';
    const path = paths.get(person.id);
    if (path) return describeAncestor(person.sex, path);
    const blood = relations.get(person.id);
    if (blood) {
      return isHalfSibling(start, person, blood)
        ? `Half-${bySex(person.sex, 'brother', 'sister', 'sibling')}`
        : describeBloodRelation(person.sex, blood.up, blood.down);
    }
    const related = partnersOf(tree, person).find(({ id }) => relations.has(id));
    return related ? `Partner of ${related.name}` : '';
  };
};

export const lineOfDescent = (
  tree: FamilyTree,
  start: Person,
  target: Person,
): readonly Person[] => {
  const path = ancestorsOf(tree, start)
    .filter(({ person }) => person.id === target.id)
    .sort((a, b) => a.generation - b.generation)[0]?.path;
  if (!path) return [];
  const steps = path.split('');
  return steps.reduce<Person[]>(
    (chain, step) => {
      const current = chain[chain.length - 1];
      const { father, mother } = parentsOf(tree, current);
      const next = step === 'f' ? father : mother;
      return next ? [...chain, next] : chain;
    },
    [start],
  );
};

export const grandparentsByLine = (
  tree: FamilyTree,
  start: Person,
): ReadonlyMap<FamilyLine, Person> =>
  new Map(
    ancestorsOf(tree, start).flatMap(({ generation, line, person }) =>
      generation === 2 && line ? [[line, person] as const] : [],
    ),
  );
