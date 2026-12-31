import { longestLikelyLifeYears } from '../family-tree/constants';
import { isConfidential } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { childWithTag } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { unbounded } from '../living/constants';
import { findLatestBirths, lastYearOfBirth, lastYearOfDeath } from '../living/functions';
import { protectedYearsAfterDeath, releasedTag } from './constants';
import { PrivacyReason } from './types';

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
