import { birthTags, deathTags } from '../family-tree/constants';
import { parentsOf, partnershipsOf } from '../family-tree/functions';
import { FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { childrenWithTag } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { ancestorsOf, describeGeneration } from '../kinship/functions';
import { Ancestor } from '../kinship/models';
import { normaliseForSearch } from '../text/functions';
import { dismissedTag } from '../tree-editing/constants';
import {
  fewestYearsToBirthAfterFathersDeath,
  generationsWithProgress,
  longestLifeYears,
  oldestFatherAge,
  oldestMotherAge,
  youngestParentAge,
  youngestSpouseAge,
} from './constants';
import { GenerationProgress, NextStep } from './models';

type Finding = Pick<NextStep, 'title' | 'reason'> & { readonly name: string } & Partial<
    Pick<NextStep, 'missingParent' | 'eventIndex'>
  >;

const eventsOutsideLife = [...birthTags, ...deathTags, 'PROB', 'WILL'];

const yearOf = (event: LifeEvent | undefined): number | undefined => event?.date?.year;

const isSet = <T>(value: T | undefined | false | ''): value is T => Boolean(value);

const describeBirthHint = (person: Person): string => {
  const year = person.birth?.date?.shortText;
  const place = person.birth?.place;
  if (!year && !place)
    return 'Find when and where they were born first. A baptism names the parents.';
  const where = [place && `in ${place}`, year && `around ${year.replace('c. ', '')}`]
    .filter(isSet)
    .join(' ');
  return `Look for the baptism ${where}. It usually names both parents.`;
};

const findMissingParents = (tree: FamilyTree, person: Person): readonly Finding[] => {
  const { father, mother } = parentsOf(tree, person);
  const reason = describeBirthHint(person);
  if (!father && !mother) {
    return [
      {
        name: 'parents',
        title: `Who were the parents of ${person.name}?`,
        reason,
        missingParent: 'mother',
      },
    ];
  }
  if (father && mother) return [];
  const missingParent = father ? 'mother' : 'father';
  const known = father ?? mother;
  return [
    {
      name: missingParent,
      title: `Who was the ${missingParent} of ${person.name}?`,
      reason: `${known?.name} is known. ${reason}`,
      missingParent,
    },
  ];
};

const findMissingDates = (person: Person): readonly Finding[] => {
  const hasBirth = yearOf(person.birth) !== undefined;
  const hasDeath = yearOf(person.death) !== undefined;
  return [
    !hasBirth && {
      name: 'birth',
      title: `When was ${person.name} born?`,
      reason: hasDeath
        ? 'The burial record often gives an age, which leads to the year of birth.'
        : 'A census gives an age, and from there you can find the baptism.',
      eventIndex: person.birth?.index,
    },
    hasBirth &&
      !hasDeath &&
      person.isDeceased && {
        name: 'death',
        title: `When did ${person.name} die?`,
        reason: `Born ${person.birth?.date?.text}, and no death is recorded. Follow them through the censuses until they are gone.`,
        eventIndex: person.death?.index,
      },
  ].filter(isSet);
};

const findMissingSource = (person: Person): readonly Finding[] =>
  person.evidence === 'none' || person.evidence === 'copied'
    ? [
        {
          name: 'source',
          title: `Where do the facts about ${person.name} come from?`,
          reason:
            person.evidence === 'copied'
              ? 'The only sources are other people’s trees. Find the record they are based on.'
              : 'Write down the record, the person who told you, or the paper you have at home.',
        },
      ]
    : [];

const findLifeConflicts = (person: Person): readonly Finding[] => {
  const [born, died] = [yearOf(person.birth), yearOf(person.death)];
  if (born === undefined) return [];
  const strayEvent = person.events.find(
    ({ tag, date }) =>
      died !== undefined &&
      date?.year !== undefined &&
      date.year > died &&
      !eventsOutsideLife.includes(tag),
  );
  return [
    died !== undefined &&
      died < born && {
        name: 'death-before-birth',
        title: `${person.name} died before being born`,
        reason: `Born ${person.birth?.date?.text}, died ${person.death?.date?.text}.`,
      },
    died !== undefined &&
      died - born > longestLifeYears && {
        name: 'very-old',
        title: `${person.name} would have lived to ${died - born}`,
        reason: `Born ${person.birth?.date?.text}, died ${person.death?.date?.text}. These may be two people with the same name.`,
      },
    strayEvent && {
      name: `after-death-${strayEvent.tag}`,
      title: `${strayEvent.label} after ${person.name} died`,
      reason: `The ${strayEvent.label.toLowerCase()} is dated ${strayEvent.date?.text}, but the death is ${person.death?.date?.text}.`,
      eventIndex: strayEvent.index,
    },
  ].filter(isSet);
};

const findChildConflict = (
  parent: Person,
  child: Person,
  isMother: boolean,
): Finding | undefined => {
  const [born, died, childBorn] = [parent.birth, parent.death, child.birth].map(yearOf);
  if (childBorn === undefined) return undefined;
  const oldest = isMother ? oldestMotherAge : oldestFatherAge;
  const age = born === undefined ? undefined : childBorn - born;
  if (age !== undefined && age < youngestParentAge) {
    return {
      name: `young-${child.id}`,
      title:
        age < 0
          ? `${parent.name} is younger than their child ${child.name}`
          : `${parent.name} was ${age} when ${child.name} was born`,
      reason: `Born ${parent.birth?.date?.text}, and the child ${child.birth?.date?.text}.`,
    };
  }
  if (age !== undefined && age > oldest) {
    return {
      name: `old-${child.id}`,
      title: `${parent.name} was ${age} when ${child.name} was born`,
      reason: `Born ${parent.birth?.date?.text}, and the child ${child.birth?.date?.text}. A generation may be missing.`,
    };
  }
  const slack = isMother ? 0 : fewestYearsToBirthAfterFathersDeath;
  return died !== undefined && childBorn > died + slack
    ? {
        name: `posthumous-${child.id}`,
        title: `${child.name} was born after ${parent.name} died`,
        reason: `The death is ${parent.death?.date?.text}, the birth ${child.birth?.date?.text}.`,
      }
    : undefined;
};

const findFamilyConflicts = (tree: FamilyTree, person: Person): readonly Finding[] => {
  const born = yearOf(person.birth);
  const early = person.events.find(
    ({ tag, date }) =>
      tag === 'MARR' &&
      born !== undefined &&
      date?.year !== undefined &&
      date.year - born < youngestSpouseAge,
  );
  return [
    early && {
      name: 'early-marriage',
      title: `${person.name} married at ${(yearOf(early) ?? 0) - (born ?? 0)}`,
      reason: `Born ${person.birth?.date?.text}, married ${early.date?.text}.`,
    },
    ...partnershipsOf(tree, person).flatMap(({ family, children }) =>
      children.map((child) => findChildConflict(person, child, family.motherId === person.id)),
    ),
  ].filter(isSet);
};

const findTwins = (tree: FamilyTree): readonly { person: Person; other: Person }[] => {
  const seen = new Map<string, Person>();
  return [...tree.people.values()].flatMap((person) => {
    const { birth, surname } = person;
    if (!surname || birth?.date?.year === undefined || birth.date.year === birth.date.sortValue) {
      return [];
    }
    const key = `${normaliseForSearch(person.name)}|${birth.date.text}`;
    const other = seen.get(key);
    seen.set(key, person);
    return other ? [{ person, other }] : [];
  });
};

export const readDismissedSteps = (records: GedcomRecords): ReadonlySet<string> =>
  new Set(
    records.flatMap((record) =>
      childrenWithTag(record, dismissedTag).map(({ value }) => `${record.id}|${value}`),
    ),
  );

export const findNextSteps = (
  tree: FamilyTree,
  start: Person,
  dismissed: ReadonlySet<string>,
): readonly NextStep[] => {
  const ancestors = ancestorsOf(tree, start);
  const generations = new Map(ancestors.map(({ person, generation }) => [person.id, generation]));
  const toSteps =
    (kind: NextStep['kind'], person: Person) =>
    ({ name, title, reason, missingParent, eventIndex }: Finding): NextStep => ({
      key: `${person.id}|${name}`,
      kind,
      person,
      generation: generations.get(person.id) ?? Number.POSITIVE_INFINITY,
      title,
      reason,
      missingParent,
      eventIndex,
    });

  const conflicts = [
    ...[...tree.people.values()].flatMap((person) =>
      [...findLifeConflicts(person), ...findFamilyConflicts(tree, person)].map(
        toSteps('conflict', person),
      ),
    ),
    ...findTwins(tree).map(({ person, other }) =>
      toSteps(
        'conflict',
        person,
      )({
        name: `twin-${other.id}`,
        title: `${person.name} is in the tree twice`,
        reason: `Two people have this name and were born ${person.birth?.date?.text}.`,
      }),
    ),
  ].sort((a, b) => a.generation - b.generation);

  const alongTheLine = ancestors.flatMap(({ person }) => [
    ...findMissingParents(tree, person).map(toSteps('parents', person)),
    ...findMissingDates(person).map(toSteps('dates', person)),
    ...findMissingSource(person).map(toSteps('source', person)),
  ]);
  return [...conflicts, ...alongTheLine].filter(({ key }) => !dismissed.has(key));
};

export const nameOfStep = ({ key }: NextStep): string => key.slice(key.indexOf('|') + 1);

export const measureProgress = (ancestors: readonly Ancestor[]): readonly GenerationProgress[] => {
  const deepest = ancestors.at(-1)?.generation ?? 0;
  const count = Math.min(deepest + 1, generationsWithProgress);
  return Array.from({ length: count }, (_, index) => index + 1).map((generation) => ({
    generation,
    label: describeGeneration(generation),
    known: ancestors.filter((ancestor) => ancestor.generation === generation).length,
    possible: 2 ** generation,
  }));
};
