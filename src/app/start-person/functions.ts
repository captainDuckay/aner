import { FamilyTree, Person } from '../family-tree/models';
import { parentsOf } from '../family-tree/functions';
import { StartSuggestion } from './models';

const suggestionCount = 6;

const hasChildren = (tree: FamilyTree, person: Person): boolean =>
  person.partnerFamilyIds.some((id) => (tree.families.get(id)?.childIds.length ?? 0) > 0);

const measureAncestry = (
  tree: FamilyTree,
  person: Person,
): Pick<StartSuggestion, 'ancestorCount' | 'generations'> => {
  const seen = new Set([person]);
  let generation = [person];
  let generations = 0;
  while (generation.length > 0) {
    const parents = generation.flatMap((child) => {
      const { father, mother } = parentsOf(tree, child);
      return [father, mother].filter((parent) => parent !== undefined);
    });
    generation = [...new Set(parents)].filter((parent) => !seen.has(parent));
    for (const parent of generation) seen.add(parent);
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
  const deepest = [...families.values()]
    .map((person): StartSuggestion => ({ person, ...measureAncestry(tree, person) }))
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
