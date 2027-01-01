import { GedcomDate } from '../dates/models';
import { deathTags, longestLikelyLifeYears } from '../family-tree/constants';
import { hasUncertainParents, kindOfParent, parentsIn } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { oldestLikelyParentYears, unbounded, youngestLikelyParentYears } from './constants';

// "After 1900" has no last year, so it says nothing about how long ago it was.
const lastYearOf = (date: GedcomDate | undefined): number => {
  if (date?.era === 'galactic') return Number.NEGATIVE_INFINITY;
  return date?.span ? Math.floor(date.span[1]) : unbounded;
};

const earliest = (years: readonly number[]): number => Math.min(unbounded, ...years);

export const lastYearOfBirth = ({ birth }: Person): number => lastYearOf(birth?.date);

export const lastYearOfDeath = ({ id, events }: Person): number =>
  earliest(
    events
      .filter(({ ownerId, tag }) => ownerId === id && deathTags.includes(tag))
      .map(({ date }) => lastYearOf(date)),
  );

// A date of birth outranks every other clue, because a slip in one of those could show the living.
const rememberEach = (
  measure: (person: Person, visit: (relative: Person) => number) => number,
): ((person: Person) => number) => {
  const known = new Map<string, number>();
  const visiting = new Set<string>();
  const visit = (person: Person): number => {
    const year = known.get(person.id);
    if (year !== undefined) return year;
    if (visiting.has(person.id)) return unbounded;
    visiting.add(person.id);
    const born = lastYearOfBirth(person);
    const found = born === unbounded ? measure(person, visit) : born;
    known.set(person.id, found);
    return found;
  };
  return visit;
};

// The last year someone can have been born, from their own dates, their children and their parents.
export const findLatestBirths = (tree: FamilyTree): ((person: Person) => number) => {
  const familiesWith = (ids: readonly string[]) => ids.flatMap((id) => tree.families.get(id) ?? []);

  const fromDescendants = rememberEach((person, visit) =>
    earliest([
      ...person.events.map(({ date }) => lastYearOf(date)),
      ...familiesWith(person.partnerFamilyIds).flatMap((family) =>
        family.childIds
          .flatMap((id) => tree.people.get(id) ?? [])
          .filter(
            (child) =>
              kindOfParent(child, family, person.id) === 'birth' &&
              !hasUncertainParents(child, family.id),
          )
          .map((child) => visit(child) - youngestLikelyParentYears),
      ),
    ]),
  );

  return rememberEach((person, visit) =>
    earliest([
      fromDescendants(person),
      ...familiesWith(
        person.parentFamilyIds.filter((id) => !hasUncertainParents(person, id)),
      ).flatMap((family) =>
        parentsIn(tree, family)
          .filter((parent) => kindOfParent(person, family, parent.id) === 'birth')
          .flatMap((parent) => [
            lastYearOfDeath(parent) + 1,
            visit(parent) + oldestLikelyParentYears,
          ]),
      ),
    ]),
  );
};

export const findLivingIds = (tree: FamilyTree, currentYear: number): ReadonlySet<string> => {
  const latestBirthOf = findLatestBirths(tree);
  return new Set(
    [...tree.people.values()]
      .filter(
        (person) => !person.death && latestBirthOf(person) + longestLikelyLifeYears >= currentYear,
      )
      .map(({ id }) => id),
  );
};
