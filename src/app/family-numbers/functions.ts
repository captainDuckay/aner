import { GedcomDate } from '../dates/models';
import { hasUncertainParents, parentKindsOf, parentsOf } from '../family-tree/functions';
import { Family, FamilyTree, Person } from '../family-tree/models';
import { Sex } from '../family-tree/types';
import { currentLocale, translate } from '../language/functions';
import { ageAt } from '../life-story/functions';
import { findLivingIds } from '../living/functions';
import {
  longestLifeYears,
  oldestFatherAge,
  oldestMotherAge,
  youngestParentAge,
} from '../next-steps/constants';
import {
  earlyDeathAge,
  longestMarriageYears,
  mostNames,
  yearsPerPeriod,
  yearsUntilLivesAreComplete,
} from './constants';
import { FamilyRecord, LifespanPeriod, Lifespans, NameCount } from './models';

interface Measure {
  readonly person: Person;
  readonly amount: number;
}

interface Marriage extends Measure {
  readonly partner: Person;
}

const ageAtDeath = (person: Person): number | undefined => {
  const age = ageAt(person, person.death);
  return age !== undefined && age <= longestLifeYears ? age : undefined;
};

export const measureLifespans = (tree: FamilyTree, now: Date): Lifespans => {
  const lives = [...tree.people.values()].flatMap((person) => {
    const { year, era = 'common' } = person.birth?.date ?? {};
    const age = ageAtDeath(person);
    const isComplete = year !== undefined && year + yearsUntilLivesAreComplete <= now.getFullYear();
    return isComplete && age !== undefined ? [{ year, era, age }] : [];
  });
  const byPeriod = Map.groupBy(
    lives,
    ({ year }) => Math.floor(year / yearsPerPeriod) * yearsPerPeriod,
  );
  const periods = [...byPeriod].map(([start, group]): LifespanPeriod => ({
    start,
    era: group[0].era,
    average: Math.round(group.reduce((sum, { age }) => sum + age, 0) / group.length),
    count: group.length,
  }));
  return {
    periods: periods.sort((a, b) => a.start - b.start),
    diedYoung: lives.filter(({ age }) => age < earlyDeathAge).length,
  };
};

const countNames = (names: readonly string[]): readonly NameCount[] => {
  const { compare } = new Intl.Collator(currentLocale());
  return [...Map.groupBy(names.filter(Boolean), (name) => name)]
    .map(([name, found]) => ({ name, count: found.length }))
    .filter(({ count }) => count > 1)
    .sort((a, b) => b.count - a.count || compare(a.name, b.name))
    .slice(0, mostNames);
};

const isName = (word: string): boolean => /^\p{Lu}\p{Ll}+/u.test(word);

export const countGivenNames = (tree: FamilyTree, sex: Sex): readonly NameCount[] =>
  countNames(
    [...tree.people.values()]
      .filter((person) => person.sex === sex)
      .map(({ givenName }) => givenName.split(' ')[0])
      .filter(isName),
  );

export const countSurnames = (tree: FamilyTree): readonly NameCount[] =>
  countNames([...tree.people.values()].map(({ surname }) => surname).filter(isName));

const isWellKnown = (date: GedcomDate | undefined): boolean =>
  date !== undefined && ['day', 'month', 'year'].includes(date.form);

const pickMost = <T extends Measure>(measures: readonly T[]): T | undefined =>
  measures.reduce<T | undefined>(
    (best, measure) => (!best || measure.amount > best.amount ? measure : best),
    undefined,
  );

const pickLeast = <T extends Measure>(measures: readonly T[]): T | undefined =>
  measures.reduce<T | undefined>(
    (best, measure) => (!best || measure.amount < best.amount ? measure : best),
    undefined,
  );

const measureLives = (tree: FamilyTree): readonly Measure[] =>
  [...tree.people.values()].flatMap((person) => {
    const amount = ageAtDeath(person);
    return amount !== undefined &&
      isWellKnown(person.birth?.date) &&
      isWellKnown(person.death?.date)
      ? [{ person, amount }]
      : [];
  });

const measureChildren = (tree: FamilyTree): readonly Measure[] =>
  [...tree.people.values()].map((person) => ({
    person,
    amount: new Set(person.partnerFamilyIds.flatMap((id) => tree.families.get(id)?.childIds ?? []))
      .size,
  }));

const measureParentAges = (tree: FamilyTree): readonly Measure[] =>
  [...tree.people.values()].flatMap((child) => {
    if (!isWellKnown(child.birth?.date) || hasUncertainParents(child)) return [];
    const { father, mother } = parentsOf(tree, child);
    const kinds = parentKindsOf(child);
    return [
      { person: father, kind: kinds.father, oldest: oldestFatherAge },
      { person: mother, kind: kinds.mother, oldest: oldestMotherAge },
    ].flatMap(({ person, kind, oldest }) => {
      const amount = person && ageAt(person, child.birth);
      return person &&
        kind === 'birth' &&
        amount !== undefined &&
        amount >= youngestParentAge &&
        amount <= oldest &&
        isWellKnown(person.birth?.date)
        ? [{ person, amount }]
        : [];
    });
  });

const measureMarriages = (tree: FamilyTree, now: Date): readonly Marriage[] => {
  const living = findLivingIds(tree, now.getFullYear());
  const findEnd = (person: Person): number | undefined =>
    living.has(person.id) ? now.getFullYear() : person.death?.date?.year;
  return [...tree.families.values()].flatMap(({ fatherId, motherId, events }: Family) => {
    const [person, partner] = [fatherId, motherId].map((id) => tree.people.get(id ?? ''));
    const wedding = events.find(({ tag }) => tag === 'MARR')?.date;
    if (!person || !partner || wedding?.year === undefined || !isWellKnown(wedding)) return [];
    const [end, otherEnd] = [findEnd(person), findEnd(partner)];
    if (end === undefined || otherEnd === undefined || events.some(({ tag }) => tag === 'DIV'))
      return [];
    const amount = Math.min(end, otherEnd) - wedding.year;
    return amount <= longestMarriageYears ? [{ person, partner, amount }] : [];
  });
};

export const findFamilyRecords = (tree: FamilyTree, now: Date): readonly FamilyRecord[] => {
  const years = (count: number) => translate('counts.years', { count });
  const parents = measureParentAges(tree);
  const life = pickMost(measureLives(tree));
  const children = pickMost(measureChildren(tree));
  const marriage = pickMost(measureMarriages(tree, now));
  const youngest = pickLeast(parents);
  const oldest = pickMost(parents);
  const describe = (label: string, measure: Measure | undefined, value: string) =>
    measure && measure.amount > 0 ? [{ label, person: measure.person, value }] : [];
  return [
    ...describe(translate('familyNumbers.longestLife'), life, years(life?.amount ?? 0)),
    ...describe(
      translate('familyNumbers.longestMarriage'),
      marriage,
      translate('familyNumbers.withPartner', {
        years: years(marriage?.amount ?? 0),
        partner: marriage?.partner.name,
      }),
    ),
    ...describe(
      translate('familyNumbers.mostChildren'),
      children,
      translate('counts.children', { count: children?.amount ?? 0 }),
    ),
    ...describe(translate('familyNumbers.youngestParent'), youngest, years(youngest?.amount ?? 0)),
    ...describe(translate('familyNumbers.oldestParent'), oldest, years(oldest?.amount ?? 0)),
  ];
};
