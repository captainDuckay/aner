import { FamilyTree, Person } from '../family-tree/models';
import { parentsOf } from '../family-tree/functions';
import { StartSuggestion } from './models';

const suggestionCount = 6;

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

export const suggestStartPeople = (tree: FamilyTree): readonly StartSuggestion[] => {
  const people = [...tree.people.values()];
  const youngest = people.filter((person) => !hasChildren(tree, person));
  const families = new Map(
    youngest.map((person) => [person.parentFamilyIds[0] ?? person.id, person] as const),
  );
  const parents = indexParents(tree);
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
