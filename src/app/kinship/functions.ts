import {
  countSharedParents,
  describeParent,
  describeUpbringing,
  hasUncertainParents,
  isOnlyPossibleChild,
  kindOfParent,
  parentKindsOf,
  parentsOf,
  partnersOf,
  peopleWithIds,
  tellUncertainParents,
} from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { Sex } from '../family-tree/types';
import { kinshipWordsIn } from '../kinship-words/constants';
import { BloodRelation } from '../kinship-words/models';
import { currentLanguage } from '../language/functions';
import { familyLines } from './constants';
import { Ancestor, ParentStep, RelationPath } from './models';
import { FamilyLine, RelationFinder } from './types';

const kinshipWords = () => kinshipWordsIn[currentLanguage()];

export const lineOf = (path: string): FamilyLine | undefined =>
  familyLines.find((line) => path.startsWith(line));

// A breadth-first walk that visits everyone once. Large trees repeat ancestors so often
// that following every path would never finish.
export const ancestorsOf = (
  tree: FamilyTree,
  start: Person,
  mostGenerations = Number.POSITIVE_INFINITY,
): readonly Ancestor[] => {
  const seen = new Set([start.id]);
  const found: Ancestor[] = [
    { key: 'start', person: start, path: '', generation: 0, line: undefined },
  ];
  for (const { person, path } of found) {
    if (path.length >= mostGenerations) break;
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

export const describeDescendant = (sex: Sex, generation: number): string =>
  kinshipWords().describeRelative(sex, { up: 0, down: generation, side: '' });

export const describeGeneration = (generation: number): string =>
  generation === 0 ? kinshipWords().startPerson : kinshipWords().describeGeneration(generation);

const childPathOf = (path: string): string | undefined => (path ? path.slice(0, -1) : undefined);

const childrenOf = (tree: FamilyTree, person: Person): readonly Person[] =>
  peopleWithIds(
    tree,
    person.partnerFamilyIds.flatMap((id) => tree.families.get(id)?.childIds ?? []),
  );

const likelyChildrenOf = (tree: FamilyTree, person: Person): readonly Person[] =>
  person.partnerFamilyIds.flatMap((id) =>
    peopleWithIds(tree, tree.families.get(id)?.childIds ?? []).filter(
      (child) => !isOnlyPossibleChild(child, id),
    ),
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
      for (const child of likelyChildrenOf(tree, person)) {
        if (!relations.has(child.id)) enqueue(child, next);
      }
    }
  }
  return relations;
};

const describeSibling = (tree: FamilyTree, start: Person, person: Person): string => {
  const shared = countSharedParents(tree, start, person);
  if (shared === 1) return kinshipWords().describeHalfSibling(person.sex);
  return shared === 0
    ? kinshipWords().describeStepSibling(person.sex)
    : kinshipWords().describeRelative(person.sex, { up: 1, down: 1, side: '' });
};

const uncapitalise = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

export const createRelationFinder = (tree: FamilyTree, start: Person): RelationFinder => {
  const ancestors = ancestorsOf(tree, start);
  const paths = new Map(ancestors.map(({ person, path }) => [person.id, path]));
  const relations = findBloodRelations(tree, ancestors);
  const partnerIds = new Set(partnersOf(tree, start).map(({ id }) => id));

  return (person) => {
    if (person.id === start.id) return kinshipWords().startPerson;
    const path = paths.get(person.id);
    if (path?.length === 1) {
      const kind = parentKindsOf(start)[path === 'f' ? 'father' : 'mother'];
      if (kind !== 'birth') return describeParent(person, kind);
    }
    if (path) return describeAncestor(person.sex, path);
    const blood = relations.get(person.id);
    if (blood) {
      const isSibling = blood.up === 1 && blood.down === 1;
      const isFromAnotherFamily = start.parentFamilyIds[0] !== person.parentFamilyIds[0];
      const relation =
        isSibling && isFromAnotherFamily
          ? describeSibling(tree, start, person)
          : kinshipWords().describeRelative(person.sex, blood);
      return partnerIds.has(person.id)
        ? `${relation}, ${uncapitalise(kinshipWords().describePartner(start.name))}`
        : relation;
    }
    const related = partnersOf(tree, person).find(({ id }) => relations.has(id));
    return related ? kinshipWords().describePartner(related.name) : '';
  };
};

const followPath = (tree: FamilyTree, start: Person, path: string): readonly Person[] =>
  path.split('').reduce<Person[]>(
    (chain, step) => {
      const { father, mother } = parentsOf(tree, chain[chain.length - 1]);
      const next = step === 'f' ? father : mother;
      return next ? [...chain, next] : chain;
    },
    [start],
  );

const findBloodPath = (
  tree: FamilyTree,
  start: Person,
  person: Person,
): RelationPath | undefined => {
  const paths = new Map(
    ancestorsOf(tree, person).map((ancestor) => [ancestor.person.id, ancestor]),
  );
  const shared = ancestorsOf(tree, start)
    .flatMap(({ person: ancestor, path }) => {
      const other = paths.get(ancestor.id);
      return other ? [{ ancestor, path, otherPath: other.path }] : [];
    })
    .sort((a, b) => a.path.length + a.otherPath.length - b.path.length - b.otherPath.length);
  if (shared.length === 0) return undefined;

  const [{ path, otherPath }] = shared;
  const isInNearestCouple = (candidate: { readonly path: string; readonly otherPath: string }) =>
    childPathOf(candidate.path) === childPathOf(path) &&
    childPathOf(candidate.otherPath) === childPathOf(otherPath);
  return {
    shared: shared.filter(isInNearestCouple).map(({ ancestor }) => ancestor),
    toStart: followPath(tree, start, path).slice(0, -1).reverse(),
    toPerson: followPath(tree, person, otherPath).slice(0, -1).reverse(),
    startPartner: undefined,
    partner: undefined,
  };
};

const findPathToPartner = (
  tree: FamilyTree,
  from: Person,
  person: Person,
): RelationPath | undefined => {
  for (const partner of partnersOf(tree, person)) {
    const path = partner.id === from.id ? undefined : findBloodPath(tree, from, partner);
    if (path) return path;
  }
  return undefined;
};

export const findRelationPath = (
  tree: FamilyTree,
  start: Person,
  person: Person,
): RelationPath | undefined => {
  if (person.id === start.id) return undefined;
  const path = findBloodPath(tree, start, person);
  if (path) return path;
  const toPartner = findPathToPartner(tree, start, person);
  if (toPartner) return { ...toPartner, partner: person };
  const fromPartner = findPathToPartner(tree, person, start);
  if (!fromPartner) return undefined;
  const { shared, toStart, toPerson } = fromPartner;
  return { shared, toStart: toPerson, toPerson: toStart, startPartner: start, partner: undefined };
};

// Beyond third cousins, neither of them is likely to have known.
const generationsWorthTelling = 4;

export const describeParentsKinship = (tree: FamilyTree, person: Person): string => {
  const { father, mother } = parentsOf(tree, person);
  const kinds = parentKindsOf(person);
  if (!father || !mother || kinds.father !== 'birth' || kinds.mother !== 'birth') return '';
  if (hasUncertainParents(person)) return '';
  const [ofFather, ofMother] = [father, mother].map((parent) =>
    ancestorsOf(tree, parent, generationsWorthTelling),
  );
  const known = new Map(ofMother.map((ancestor) => [ancestor.person.id, ancestor.generation]));
  const [closest] = ofFather
    .flatMap(({ person: ancestor, generation }) => {
      const motherUp = known.get(ancestor.id);
      return motherUp === undefined ? [] : [{ fatherUp: generation, motherUp }];
    })
    .sort((a, b) => a.fatherUp + a.motherUp - b.fatherUp - b.motherUp);
  if (!closest) return '';
  const areSiblings = closest.fatherUp === 1 && closest.motherUp === 1;
  const isHalf = areSiblings && countSharedParents(tree, father, mother) === 1;
  return kinshipWords().describeCouple({ ...closest, isHalf });
};

const listSteps = ({ shared, toStart, toPerson }: RelationPath): readonly ParentStep[] =>
  [toStart, toPerson].flatMap((chain) => [
    ...(chain.length > 0 ? shared.map((parent) => ({ child: chain[0], parent })) : []),
    ...chain.slice(1).map((child, index) => ({ child, parent: chain[index] })),
  ]);

export const tellUncertainSteps = (path: RelationPath): readonly string[] =>
  listSteps(path).flatMap(({ child, parent }) =>
    hasUncertainParents(child) ? [tellUncertainParents(child, child.name, parent.name)] : [],
  );

export const tellStepsNotByBirth = (tree: FamilyTree, path: RelationPath): readonly string[] =>
  listSteps(path).flatMap(({ child, parent }) => {
    const family = tree.families.get(child.parentFamilyIds[0]);
    const kind = family ? kindOfParent(child, family, parent.id) : 'birth';
    return kind === 'birth' ? [] : [describeUpbringing(child.name, parent.name, kind)];
  });

export const descendantsInOrder = (tree: FamilyTree, person: Person): ReadonlySet<Person> => {
  const found = new Set<Person>();
  let generation: readonly Person[] = [person];
  while (generation.length > 0) {
    generation = generation
      .flatMap((parent) => childrenOf(tree, parent))
      .filter((child) => !found.has(child));
    for (const child of generation) found.add(child);
  }
  return found;
};

export const findSharedDescendant = (
  tree: FamilyTree,
  first: Person,
  second: Person,
): Person | undefined => {
  const others = descendantsInOrder(tree, second);
  return [...descendantsInOrder(tree, first)].find((person) => others.has(person));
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
