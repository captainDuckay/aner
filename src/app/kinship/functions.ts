import { parentsOf, partnersOf, peopleWithIds } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { Sex } from '../family-tree/types';
import { kinshipWordsIn } from '../kinship-words/constants';
import { BloodRelation } from '../kinship-words/models';
import { currentLanguage } from '../language/functions';
import { familyLines } from './constants';
import { Ancestor } from './models';
import { FamilyLine, RelationFinder } from './types';

const kinshipWords = () => kinshipWordsIn[currentLanguage()];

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

export const describeAncestor = (sex: Sex, path: string): string =>
  kinshipWords().describeAncestor(sex, path);

export const describeGeneration = (generation: number): string =>
  generation === 0 ? kinshipWords().startPerson : kinshipWords().describeGeneration(generation);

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
  for (const { person, generation, path } of ancestors) {
    enqueue(person, { up: generation, down: 0, side: path.charAt(0) });
  }

  for (let distance = 0; distance < queues.length; distance++) {
    for (const { person, relation } of queues[distance] ?? []) {
      if (relations.has(person.id)) continue;
      relations.set(person.id, relation);
      const next = { ...relation, down: relation.down + 1 };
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
    if (person.id === start.id) return kinshipWords().startPerson;
    const path = paths.get(person.id);
    if (path) return describeAncestor(person.sex, path);
    const blood = relations.get(person.id);
    if (blood) {
      return isHalfSibling(start, person, blood)
        ? kinshipWords().describeHalfSibling(person.sex)
        : kinshipWords().describeRelative(person.sex, blood);
    }
    const related = partnersOf(tree, person).find(({ id }) => relations.has(id));
    return related ? kinshipWords().describePartner(related.name) : '';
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
