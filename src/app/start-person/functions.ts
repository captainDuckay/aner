import { FamilyTree, Person } from '../family-tree/models';
import { parentsOf } from '../family-tree/functions';
import { descendantsInOrder } from '../kinship/functions';
import { SeparateFamilies, SeparateFamily, StartSuggestion } from './models';

const suggestionCount = 6;
const choicesPerFamily = 3;
const mostFamilies = 8;
const mostAlone = 12;

const hasChildren = (tree: FamilyTree, person: Person): boolean =>
  person.partnerFamilyIds.some((id) => (tree.families.get(id)?.childIds.length ?? 0) > 0);

type ParentIndex = ReadonlyMap<Person, readonly Person[]>;

const indexParents = (tree: FamilyTree): ParentIndex =>
  new Map(
    [...tree.people.values()].map((person) => {
      const { father, mother } = parentsOf(tree, person);
      return [person, [father, mother].filter((parent) => parent !== undefined)];
    }),
  );

const measureAncestry = (
  parents: ParentIndex,
  person: Person,
): Pick<StartSuggestion, 'ancestorCount' | 'generations'> => {
  const seen = new Set([person]);
  let generation: readonly Person[] = [person];
  let generations = 0;
  while (generation.length > 0) {
    const next: Person[] = [];
    for (const child of generation) {
      for (const parent of parents.get(child) ?? []) {
        if (seen.has(parent)) continue;
        seen.add(parent);
        next.push(parent);
      }
    }
    generation = next;
    generations++;
  }
  return { ancestorCount: seen.size - 1, generations };
};

const latestBirth = ({ person }: StartSuggestion): number => person.birth?.date?.year ?? 0;

const suggestAmong = (
  tree: FamilyTree,
  people: readonly Person[],
  parents: ParentIndex,
): readonly StartSuggestion[] => {
  const youngest = people.filter((person) => !hasChildren(tree, person));
  const families = new Map(
    youngest.map((person) => [person.parentFamilyIds[0] ?? person.id, person] as const),
  );
  const deepest = [...families.values()]
    .map((person): StartSuggestion => ({ person, ...measureAncestry(parents, person) }))
    .sort((a, b) => b.ancestorCount - a.ancestorCount || latestBirth(b) - latestBirth(a));
  const siblings = deepest
    .slice(0, suggestionCount)
    .flatMap((suggestion) =>
      youngest
        .filter(
          ({ id, parentFamilyIds }) =>
            id === suggestion.person.id ||
            (parentFamilyIds[0] !== undefined &&
              parentFamilyIds[0] === suggestion.person.parentFamilyIds[0]),
        )
        .map((person) => ({ ...suggestion, person })),
    );
  const suggestions = siblings.slice(0, suggestionCount);
  return suggestions.length > 0
    ? suggestions
    : people
        .slice(0, suggestionCount)
        .map((person) => ({ person, ancestorCount: 0, generations: 1 }));
};

export const suggestStartPeople = (tree: FamilyTree): readonly StartSuggestion[] =>
  suggestAmong(tree, [...tree.people.values()], indexParents(tree));

const closestTo = (tree: FamilyTree, person: Person): readonly Person[] =>
  [...person.parentFamilyIds, ...person.partnerFamilyIds]
    .flatMap((id) => tree.families.get(id) ?? [])
    .flatMap(({ fatherId, motherId, childIds }) => [fatherId, motherId, ...childIds])
    .flatMap((id) => tree.people.get(id ?? '') ?? []);

const findConnected = (tree: FamilyTree): readonly (readonly Person[])[] => {
  const seen = new Set<Person>();
  const groups: Person[][] = [];
  for (const start of tree.people.values()) {
    if (seen.has(start)) continue;
    seen.add(start);
    const group = [start];
    for (const person of group) {
      for (const relative of closestTo(tree, person)) {
        if (seen.has(relative)) continue;
        seen.add(relative);
        group.push(relative);
      }
    }
    groups.push(group);
  }
  return groups.sort((a, b) => b.length - a.length);
};

const mostCommonSurname = (people: readonly Person[]): string => {
  const counts = new Map<string, number>();
  for (const { surname } of people) {
    if (surname) counts.set(surname, (counts.get(surname) ?? 0) + 1);
  }
  return [...counts].sort(([, a], [, b]) => b - a)[0]?.[0] ?? '';
};

const bestTold = (people: readonly Person[]): Person | undefined => {
  let best: Person | undefined;
  let isShared = false;
  for (const person of people) {
    const lead = person.events.length - (best?.events.length ?? 0);
    if (lead > 0) best = person;
    if (lead >= 0) isShared = lead === 0;
  }
  return isShared ? undefined : best;
};

const describeFamily = (
  tree: FamilyTree,
  people: readonly Person[],
  parents: ParentIndex,
  startId: string | undefined,
): SeparateFamily => {
  const current = people.find(({ id }) => id === startId);
  const famous = bestTold(people);
  const eldest = people.find((person) => hasChildren(tree, person) && !parents.get(person)?.length);
  const [youngest, ...others] = suggestAmong(tree, people, parents);
  const chosen = [current, famous, youngest.person, eldest, ...others.map(({ person }) => person)];
  return {
    key: people[0].id,
    name:
      famous?.surname ||
      current?.surname ||
      mostCommonSurname(people) ||
      (famous ?? youngest.person).name,
    peopleCount: people.length,
    choices: [...new Set(chosen.filter((person) => person !== undefined))]
      .slice(0, choicesPerFamily)
      .map((person) => ({
        person,
        ...measureAncestry(parents, person),
        descendantCount: descendantsInOrder(tree, person).size,
      })),
  };
};

export const findSeparateFamilies = (
  tree: FamilyTree,
  startId: string | undefined,
): SeparateFamilies => {
  const groups = findConnected(tree);
  const parents = indexParents(tree);
  const families = groups.filter(({ length }) => length > 1);
  return {
    families: families
      .slice(0, mostFamilies)
      .map((people) => describeFamily(tree, people, parents, startId)),
    alone: groups
      .filter(({ length }) => length === 1)
      .flat()
      .slice(0, mostAlone),
  };
};
