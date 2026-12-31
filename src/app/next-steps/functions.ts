import { describeYear } from '../dates/functions';
import { birthTags, deathTags } from '../family-tree/constants';
import { kindOfParent, parentsOf, partnersOf, partnershipsOf } from '../family-tree/functions';
import { FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { childrenWithTag } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { ancestorsOf, describeGeneration } from '../kinship/functions';
import { joinInWords, translate } from '../language/functions';
import { findTwice } from '../matching/functions';
import { findFathersName } from '../patronyms/functions';
import { dismissedTag } from '../tree-editing/constants';
import {
  fewestYearsToBirthAfterFathersDeath,
  firstYearOfOutlivingCensuses,
  generationsInLivingMemory,
  generationsWithProgress,
  longestLifeYears,
  oldestFatherAge,
  oldestMotherAge,
  youngestParentAge,
  youngestSpouseAge,
} from './constants';
import { GenerationProgress, NextStep } from './models';

type Finding = Pick<NextStep, 'title' | 'reason'> & { readonly name: string } & Partial<
    Pick<NextStep, 'missingParent' | 'eventIndex' | 'otherId'>
  >;

const eventsOutsideLife = [...birthTags, ...deathTags, 'PROB', 'WILL'];

const yearOf = (event: LifeEvent | undefined): number | undefined => event?.date?.year;

const isSet = <T>(value: T | undefined | false | ''): value is T => Boolean(value);

const describeBirthHint = (person: Person): string => {
  const date = person.birth?.date;
  if (date?.era === 'galactic') return '';
  const year = date?.year !== undefined && describeYear(date.year, date.era);
  const place = person.birth?.place;
  if (!year && !place) return translate('nextSteps.findWhenAndWhereThey');
  const where = [
    place && translate('nextSteps.inPlace', { place }),
    year && translate('nextSteps.around', { year }),
  ]
    .filter(isSet)
    .join(' ');
  return translate('nextSteps.lookForBaptismItUsually', { where });
};

const describeParentHint = (
  tree: FamilyTree,
  person: Person,
  fathersName: string | undefined,
  isRecent: boolean,
): string => {
  const godparents = person.associates
    .filter(({ role }) => role === 'godparent')
    .flatMap(({ personId }) => tree.people.get(personId)?.name ?? []);
  return [
    fathersName &&
      translate('nextSteps.nameTellsOfFather', { surname: person.surname, father: fathersName }),
    isRecent ? translate('nextSteps.familyProbablyKnows') : describeBirthHint(person),
    godparents.length > 0 &&
      translate('nextSteps.godparentsWereOftenFamily', { names: joinInWords(godparents) }),
  ]
    .filter(isSet)
    .join(' ');
};

const findMissingParents = (
  tree: FamilyTree,
  person: Person,
  isRecent: boolean,
): readonly Finding[] => {
  const { father, mother } = parentsOf(tree, person);
  const fathersName = father ? undefined : findFathersName(person);
  const reason = describeParentHint(tree, person, fathersName, isRecent);
  if (!father && !mother) {
    return [
      {
        name: 'parents',
        title: translate('nextSteps.whoWereParentsOf', { person: person.name }),
        reason,
        missingParent: fathersName ? 'father' : 'mother',
      },
    ];
  }
  if (father && mother) return [];
  const missingParent = father ? 'mother' : 'father';
  const known = father ?? mother;
  return [
    {
      name: missingParent,
      title: father
        ? translate('nextSteps.whoWasMotherOf', { person: person.name })
        : translate('nextSteps.whoWasFatherOf', { person: person.name }),
      reason: translate('nextSteps.isKnown', { known: known?.name, reason }).trim(),
      missingParent,
    },
  ];
};

const describeMissingBirth = (hasDeath: boolean, isRecent: boolean): string => {
  if (isRecent) return translate('nextSteps.familyProbablyKnows');
  return hasDeath
    ? translate('nextSteps.burialRecordOftenGivesAge')
    : translate('nextSteps.censusGivesAgeAndFrom');
};

const findMissingDates = (
  person: Person,
  isRecent: boolean,
  isLiving: boolean,
): readonly Finding[] => {
  const hasBirth = yearOf(person.birth) !== undefined;
  const hasDeath = yearOf(person.death) !== undefined;
  return [
    !hasBirth && {
      name: 'birth',
      title: translate('nextSteps.whenWasBorn', { person: person.name }),
      reason: describeMissingBirth(hasDeath, isRecent),
      eventIndex: person.birth?.index,
    },
    hasBirth &&
      !hasDeath &&
      !isLiving &&
      person.isDeceased && {
        name: 'death',
        title: translate('nextSteps.whenDidDie', { person: person.name }),
        reason: translate(
          (yearOf(person.birth) ?? 0) < firstYearOfOutlivingCensuses
            ? 'nextSteps.bornAndNoDeathIs'
            : 'nextSteps.bornLateAndNoDeathIs',
          { birth: person.birth?.date?.text },
        ),
        eventIndex: person.death?.index,
      },
  ].filter(isSet);
};

const findMissingSource = (person: Person): readonly Finding[] =>
  person.evidence === 'none' || person.evidence === 'otherTrees'
    ? [
        {
          name: 'source',
          title: translate('nextSteps.whereDoFactsAboutCome', { person: person.name }),
          reason:
            person.evidence === 'otherTrees'
              ? translate('nextSteps.onlySourcesAreOtherPeoples')
              : translate('nextSteps.writeDownRecordPersonWho'),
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
        title: translate('nextSteps.diedBeforeBeingBorn', { person: person.name }),
        reason: translate('nextSteps.bornDied', {
          birth: person.birth?.date?.text,
          death: person.death?.date?.text,
        }),
      },
    died !== undefined &&
      died - born > longestLifeYears && {
        name: 'very-old',
        title: translate('nextSteps.wouldHaveLivedTo', { person: person.name, age: died - born }),
        reason: translate('nextSteps.bornDiedTheseMayBe', {
          birth: person.birth?.date?.text,
          death: person.death?.date?.text,
        }),
      },
    strayEvent && {
      name: `after-death-${strayEvent.tag}`,
      title: translate('nextSteps.eventAfterDeath', {
        event: strayEvent.label,
        person: person.name,
      }),
      reason: translate('nextSteps.isDatedButDeathIs', {
        event: strayEvent.label.toLowerCase(),
        eventDate: strayEvent.date?.text,
        death: person.death?.date?.text,
      }),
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
          ? translate('nextSteps.isYoungerThanTheirChild', {
              parent: parent.name,
              child: child.name,
            })
          : translate('nextSteps.wasWhenWasBorn', { parent: parent.name, age, child: child.name }),
      reason: translate('nextSteps.bornAndChild', {
        birth: parent.birth?.date?.text,
        childBorn: child.birth?.date?.text,
      }),
    };
  }
  if (age !== undefined && age > oldest) {
    return {
      name: `old-${child.id}`,
      title: translate('nextSteps.wasWhenWasBorn', { parent: parent.name, age, child: child.name }),
      reason: translate('nextSteps.bornAndChildGenerationMay', {
        birth: parent.birth?.date?.text,
        childBorn: child.birth?.date?.text,
      }),
    };
  }
  const slack = isMother ? 0 : fewestYearsToBirthAfterFathersDeath;
  return died !== undefined && childBorn > died + slack
    ? {
        name: `posthumous-${child.id}`,
        title: translate('nextSteps.wasBornAfterDied', { child: child.name, parent: parent.name }),
        reason: translate('nextSteps.deathIsBirth', {
          death: parent.death?.date?.text,
          childBorn: child.birth?.date?.text,
        }),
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
      title: translate('nextSteps.marriedAt', {
        person: person.name,
        age: (yearOf(early) ?? 0) - (born ?? 0),
      }),
      reason: translate('nextSteps.bornMarried', {
        birth: person.birth?.date?.text,
        married: early.date?.text,
      }),
    },
    ...partnershipsOf(tree, person).flatMap(({ family, children }) =>
      children
        .filter((child) => kindOfParent(child, family, person.id) === 'birth')
        .map((child) => findChildConflict(person, child, family.motherId === person.id)),
    ),
  ].filter(isSet);
};

const describeLife = (tree: FamilyTree, person: Person): string => {
  const { father, mother } = parentsOf(tree, person);
  const [birth, death] = [person.birth, person.death].map((event) => event?.date?.text);
  const parents = [father, mother].filter(isSet).map(({ name }) => name);
  const partners = partnersOf(tree, person).map(({ name }) => name);
  return [
    person.name,
    birth && translate('nextSteps.bornOn', { birth }),
    death && translate('nextSteps.diedOn', { death }),
    parents.length > 0 && translate('nextSteps.childOf', { parents: joinInWords(parents) }),
    partners.length > 0 && translate('nextSteps.marriedTo', { partners: joinInWords(partners) }),
  ]
    .filter(isSet)
    .join(', ');
};

const findDuplicates = (tree: FamilyTree): readonly (Finding & { readonly person: Person })[] =>
  findTwice(tree).map(([other, person]) => ({
    person,
    otherId: other.id,
    name: `twin-${other.id}`,
    title: translate('nextSteps.isInTreeTwice', { person: person.name }),
    reason: translate('nextSteps.alsoInTree', { life: describeLife(tree, other) }),
  }));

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
  living: ReadonlySet<string>,
): readonly NextStep[] => {
  const ancestors = ancestorsOf(tree, start);
  const generations = new Map(ancestors.map(({ person, generation }) => [person.id, generation]));
  const toSteps =
    (kind: NextStep['kind'], person: Person) =>
    ({ name, title, reason, missingParent, eventIndex, otherId }: Finding): NextStep => ({
      key: `${person.id}|${name}`,
      kind,
      person,
      generation: generations.get(person.id) ?? Number.POSITIVE_INFINITY,
      title,
      reason,
      missingParent,
      eventIndex,
      otherId,
    });

  const conflicts = [
    ...[...tree.people.values()].flatMap((person) =>
      [...findLifeConflicts(person), ...findFamilyConflicts(tree, person)].map(
        toSteps('conflict', person),
      ),
    ),
    ...findDuplicates(tree).map((finding) => toSteps('duplicate', finding.person)(finding)),
  ].sort((a, b) => a.generation - b.generation);

  const alongTheLine = ancestors.flatMap(({ person, generation }) => {
    const isLiving = living.has(person.id);
    const isRecent = isLiving && generation <= generationsInLivingMemory;
    return [
      ...findMissingParents(tree, person, isRecent).map(toSteps('parents', person)),
      ...findMissingDates(person, isRecent, isLiving).map(toSteps('dates', person)),
      ...findMissingSource(person).map(toSteps('source', person)),
    ];
  });
  return [...conflicts, ...alongTheLine].filter(({ key }) => !dismissed.has(key));
};

export const nameOfStep = ({ key }: NextStep): string => key.slice(key.indexOf('|') + 1);

// When cousins marry, one ancestor fills more than one place, and no place is missing.
export const measureProgress = (tree: FamilyTree, start: Person): readonly GenerationProgress[] => {
  const progress: GenerationProgress[] = [];
  let places = new Map([[start, 1]]);
  for (let generation = 1; generation <= generationsWithProgress && places.size > 0; generation++) {
    const next = new Map<Person, number>();
    for (const [person, times] of places) {
      const { father, mother } = parentsOf(tree, person);
      for (const parent of [father, mother].filter(isSet)) {
        next.set(parent, (next.get(parent) ?? 0) + times);
      }
    }
    progress.push({
      generation,
      label: describeGeneration(generation),
      known: [...next.values()].reduce((sum, times) => sum + times, 0),
      people: next.size,
      possible: 2 ** generation,
    });
    places = next;
  }
  return progress;
};
