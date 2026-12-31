import { longestLikelyLifeYears } from '../family-tree/constants';
import { FamilyTree, Person } from '../family-tree/models';

const youngestLikelyParentYears = 13;

const earliestSignOfLife = (tree: FamilyTree): ReadonlyMap<string, number> => {
  const years = new Map<string, number>();
  const visiting = new Set<string>();

  const visit = (person: Person): number => {
    const known = years.get(person.id);
    if (known !== undefined) return known;
    if (visiting.has(person.id)) return Number.POSITIVE_INFINITY;
    visiting.add(person.id);
    const own = person.events.flatMap(({ date }) => date?.year ?? []);
    const children = person.partnerFamilyIds
      .flatMap((id) => tree.families.get(id)?.childIds ?? [])
      .flatMap((id) => tree.people.get(id) ?? [])
      .map((child) => visit(child) - youngestLikelyParentYears);
    const earliest = Math.min(Number.POSITIVE_INFINITY, ...own, ...children);
    years.set(person.id, earliest);
    return earliest;
  };

  tree.people.forEach(visit);
  return years;
};

export const findLivingIds = (tree: FamilyTree, currentYear: number): ReadonlySet<string> => {
  const signs = earliestSignOfLife(tree);
  return new Set(
    [...tree.people.values()]
      .filter(
        ({ id, death }) =>
          !death &&
          (signs.get(id) ?? Number.POSITIVE_INFINITY) + longestLikelyLifeYears >= currentYear,
      )
      .map(({ id }) => id),
  );
};
