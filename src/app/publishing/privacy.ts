import { GedcomDate } from '../dates/models';
import { deathTags, longestLikelyLifeYears } from '../family-tree/constants';
import { isConfidential, kindOfParent, parentsIn } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { childWithTag } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import {
  oldestLikelyParentYears,
  protectedYearsAfterDeath,
  releasedTag,
  youngestLikelyParentYears,
} from './constants';
import { PrivacyReason } from './types';

const unbounded = Number.POSITIVE_INFINITY;

// "After 1900" has no last year, so it says nothing about how long ago it was.
const lastYearOf = (date: GedcomDate | undefined): number => {
  if (date?.era === 'galactic') return Number.NEGATIVE_INFINITY;
  return date?.span ? Math.floor(date.span[1]) : unbounded;
};

const earliest = (years: readonly number[]): number => Math.min(unbounded, ...years);

const lastYearOfBirth = ({ birth }: Person): number => lastYearOf(birth?.date);

const lastYearOfDeath = ({ id, events }: Person): number =>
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
const findLatestBirths = (tree: FamilyTree): ((person: Person) => number) => {
  const familiesWith = (ids: readonly string[]) => ids.flatMap((id) => tree.families.get(id) ?? []);

  const fromDescendants = rememberEach((person, visit) =>
    earliest([
      ...person.events.map(({ date }) => lastYearOf(date)),
      ...familiesWith(person.partnerFamilyIds).flatMap((family) =>
        family.childIds
          .flatMap((id) => tree.people.get(id) ?? [])
          .filter((child) => kindOfParent(child, family, person.id) === 'birth')
          .map((child) => visit(child) - youngestLikelyParentYears),
      ),
    ]),
  );

  return rememberEach((person, visit) =>
    earliest([
      fromDescendants(person),
      ...familiesWith(person.parentFamilyIds).flatMap((family) =>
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

export const findPrivatePeople = (
  records: GedcomRecords,
  tree: FamilyTree,
  now: Date,
): ReadonlyMap<string, PrivacyReason> => {
  const currentYear = now.getFullYear();
  const latestBirthOf = findLatestBirths(tree);
  const recordOf = new Map(records.map((record) => [record.id, record]));

  const reasonFor = (person: Person): PrivacyReason | undefined => {
    const record = recordOf.get(person.id);
    if (childWithTag(record, releasedTag)) return undefined;
    if (record && isConfidential(record)) return 'confidential';
    const [born, deathYear] = [lastYearOfBirth(person), lastYearOfDeath(person)];
    const isPlausible = born === unbounded || born <= deathYear;
    if (deathYear !== unbounded && isPlausible) {
      return currentYear - deathYear > protectedYearsAfterDeath ? undefined : 'recentDeath';
    }
    const latestBirth = latestBirthOf(person);
    if (latestBirth + longestLikelyLifeYears < currentYear) return undefined;
    if (person.death) return 'undatedDeath';
    return latestBirth === unbounded ? 'undated' : 'maybeAlive';
  };

  return new Map(
    [...tree.people.values()].flatMap((person) => {
      const reason = reasonFor(person);
      return reason ? [[person.id, reason] as const] : [];
    }),
  );
};
