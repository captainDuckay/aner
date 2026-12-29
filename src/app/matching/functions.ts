import {
  parentsOf,
  partnersOf,
  peopleWithIds,
  siblingsOf,
  unknownName,
} from '../family-tree/functions';
import { Family, FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { normaliseForSearch } from '../text/functions';
import {
  mostPartners,
  mostYearsApart,
  mostYearsBetweenNamesakes,
  pointsForSharedPartner,
  pointsNeeded,
  pointsNeededWithinTree,
} from './constants';
import { FamilyPairs, TreePairs } from './models';
import { MyIdByTheirId } from './types';

interface Pair {
  readonly their: Person;
  readonly my: Person;
}

interface Relatives {
  readonly father: readonly Person[];
  readonly mother: readonly Person[];
  readonly partners: readonly Person[];
  readonly children: readonly Person[];
  readonly siblings: readonly Person[];
}

const relativeKinds = ['father', 'mother', 'partners', 'children', 'siblings'] as const;

const yearsApartFor: Readonly<Record<keyof Relatives, number>> = {
  father: mostYearsApart,
  mother: mostYearsApart,
  partners: mostYearsApart,
  children: mostYearsBetweenNamesakes,
  siblings: mostYearsBetweenNamesakes,
};

// Church books and censuses spell the same name in many ways: Christen and Kristen, Sophie
// and Sofie, Jensen and Jenssen.
const soundOf = (word: string): string =>
  word
    .replaceAll('ch', 'k')
    .replaceAll('ph', 'f')
    .replaceAll('th', 't')
    .replaceAll('c', 'k')
    .replaceAll('w', 'v')
    .replaceAll('z', 's')
    .replace(/(.)\1+/g, '$1');

const soundsIn = (text: string): readonly string[] =>
  normaliseForSearch(text)
    .split(/[^\p{L}]+/u)
    .filter(Boolean)
    .map(soundOf);

const shareWord = (first: readonly string[], second: readonly string[]): boolean =>
  first.some((word) => second.includes(word));

const givenSoundsOf = (person: Person): readonly string[] =>
  person.givenName === unknownName() ? [] : soundsIn(person.givenName);

const yearsBetween = (
  first: LifeEvent | undefined,
  second: LifeEvent | undefined,
): number | undefined => {
  const [from, to] = [first?.date?.year, second?.date?.year];
  return from === undefined || to === undefined ? undefined : Math.abs(from - to);
};

const isSameDay = (first: LifeEvent | undefined, second: LifeEvent | undefined): boolean => {
  const [from, to] = [first?.date?.span, second?.date?.span];
  return Boolean(from && to && from[0] === from[1] && from[0] === to[0] && from[1] === to[1]);
};

const isSamePlace = (first: LifeEvent | undefined, second: LifeEvent | undefined): boolean =>
  Boolean(
    first?.place &&
    second?.place &&
    shareWord(soundsIn(first.place.split(',')[0]), soundsIn(second.place.split(',')[0])),
  );

// A newer copy of the same file keeps the numbers, also when a first name was corrected.
const isRenamed = (their: Person, my: Person): boolean =>
  their.id === my.id &&
  their.birth?.date !== undefined &&
  their.birth.date.text === my.birth?.date?.text &&
  shareWord(soundsIn(their.surname), soundsIn(my.surname));

const canBeSame = (their: Person, my: Person, yearsApart: number): boolean => {
  const areSexesKnown = their.sex !== 'unknown' && my.sex !== 'unknown';
  if (areSexesKnown && their.sex !== my.sex) return false;
  const [births, deaths] = [
    yearsBetween(their.birth, my.birth),
    yearsBetween(their.death, my.death),
  ];
  if (Math.min(births ?? deaths ?? 0, deaths ?? births ?? 0) > yearsApart) return false;
  const [theirNames, myNames] = [givenSoundsOf(their), givenSoundsOf(my)];
  return (
    theirNames.length === 0 ||
    myNames.length === 0 ||
    shareWord(theirNames, myNames) ||
    isRenamed(their, my)
  );
};

const countPoints = (their: Person, my: Person): number => {
  const [theirNames, myNames] = [givenSoundsOf(their), givenSoundsOf(my)];
  return [
    shareWord(theirNames, myNames) ? 2 : 0,
    theirNames[0] === myNames[0] ? 1 : 0,
    shareWord(soundsIn(their.surname), soundsIn(my.surname)) ? 1 : 0,
    yearsBetween(their.birth, my.birth) === 0 ? 2 : 0,
    yearsBetween(their.death, my.death) === 0 ? 2 : 0,
    their.id === my.id ? 1 : 0,
  ].reduce((sum, points) => sum + points, 0);
};

const relativesOf = (tree: FamilyTree, person: Person): Relatives => {
  const { father, mother } = parentsOf(tree, person);
  return {
    father: father ? [father] : [],
    mother: mother ? [mother] : [],
    partners: partnersOf(tree, person),
    children: peopleWithIds(
      tree,
      person.partnerFamilyIds.flatMap((id) => tree.families.get(id)?.childIds ?? []),
    ),
    siblings: siblingsOf(tree, person),
  };
};

const measureLikeness = (
  mine: FamilyTree,
  theirs: FamilyTree,
  { their, my }: Pair,
): number | undefined => {
  if (!canBeSame(their, my, 0)) return undefined;
  const [theirRelatives, myRelatives] = [relativesOf(theirs, their), relativesOf(mine, my)];
  const shares = (kind: keyof Relatives) =>
    theirRelatives[kind].some((theirOne) =>
      myRelatives[kind].some((myOne) => canBeSame(theirOne, myOne, yearsApartFor[kind])),
    );
  const otherParents = (['father', 'mother'] as const).filter(
    (kind) => theirRelatives[kind].length > 0 && myRelatives[kind].length > 0 && !shares(kind),
  );
  return [
    isSameDay(their.birth, my.birth) ? 3 : 0,
    isSameDay(their.death, my.death) ? 3 : 0,
    yearsBetween(their.birth, my.birth) === 0 ? 1 : 0,
    yearsBetween(their.death, my.death) === 0 ? 1 : 0,
    isSamePlace(their.birth, my.birth) ? 1 : 0,
    their.id === my.id ? 2 : 0,
    ...relativeKinds.map((kind) => (shares(kind) ? 1 : 0)),
    ...otherParents.map(() => -pointsNeeded),
  ].reduce<number>((sum, points) => sum + points, 0);
};

const groupByName = (tree: FamilyTree): ReadonlyMap<string, readonly Person[]> => {
  const groups = new Map<string, Person[]>();
  for (const person of tree.people.values()) {
    if (person.name === unknownName()) continue;
    const name = soundsIn(person.name).join(' ');
    const group = groups.get(name);
    if (group) group.push(person);
    else groups.set(name, [person]);
  }
  return groups;
};

const isWithinYears = (
  first: LifeEvent | undefined,
  second: LifeEvent | undefined,
  most: number,
): boolean => (yearsBetween(first, second) ?? 0) <= most;

const diedBeforeBirthOf = ({ death }: Person, { birth }: Person): boolean =>
  (death?.date?.year ?? Number.POSITIVE_INFINITY) < (birth?.date?.year ?? Number.NEGATIVE_INFINITY);

const couldBeTwice = (one: Person, other: Person): boolean =>
  isWithinYears(one.birth, other.birth, mostYearsBetweenNamesakes) &&
  isWithinYears(one.death, other.death, mostYearsBetweenNamesakes) &&
  !diedBeforeBirthOf(one, other) &&
  !diedBeforeBirthOf(other, one);

const isCloseRelative = (tree: FamilyTree, one: Person, other: Person): boolean => {
  const { father, mother, partners, children } = relativesOf(tree, one);
  return [...father, ...mother, ...partners, ...children].some(({ id }) => id === other.id);
};

const pairUp = <T>(items: readonly T[]): readonly (readonly [T, T])[] =>
  items.flatMap((one, index) => items.slice(index + 1).map((other) => [one, other] as const));

const haveSameFirstName = (one: Person, other: Person): boolean => {
  const [first, second] = [one, other].map((person) => givenSoundsOf(person)[0]);
  return first !== undefined && first === second;
};

const areBothBornIn = (one: Person, other: Person): boolean =>
  yearsBetween(one.birth, other.birth) === 0;

const haveSameSurname = (one: Person, other: Person): boolean =>
  shareWord(soundsIn(one.surname), soundsIn(other.surname));

// Two parents, partners or children in the same place in one family, with nearly the same name.
const findTwiceInFamilies = (tree: FamilyTree): readonly (readonly [Person, Person])[] => {
  const people = [...tree.people.values()];
  const parents = people
    .filter(({ parentFamilyIds }) => parentFamilyIds.length > 1)
    .flatMap(({ parentFamilyIds }) =>
      (['fatherId', 'motherId'] as const).flatMap((slot) =>
        pairUp(
          peopleWithIds(tree, [
            ...new Set(parentFamilyIds.map((id) => tree.families.get(id)?.[slot])),
          ]),
        ),
      ),
    );
  const partners = people
    .filter(({ partnerFamilyIds }) => partnerFamilyIds.length > 1)
    .flatMap((person) => pairUp([...new Set(partnersOf(tree, person))]))
    .filter(([one, other]) => haveSameSurname(one, other));
  const siblings = [...tree.families.values()]
    .flatMap(({ childIds }) => pairUp(peopleWithIds(tree, childIds)))
    .filter(([one, other]) => areBothBornIn(one, other));
  return [...parents, ...partners, ...siblings].filter(
    ([one, other]) =>
      haveSameFirstName(one, other) && canBeSame(one, other, 0) && couldBeTwice(one, other),
  );
};

const pointsWithinTree = (tree: FamilyTree, one: Person, other: Person): number => {
  const partnerIds = partnersOf(tree, other).map(({ id }) => id);
  const sharesPartner = partnersOf(tree, one).some(({ id }) => partnerIds.includes(id));
  const likeness = measureLikeness(tree, tree, { their: one, my: other });
  return likeness === undefined ? 0 : likeness + (sharesPartner ? pointsForSharedPartner : 0);
};

export const findTwice = (tree: FamilyTree): readonly (readonly [Person, Person])[] => {
  const namesakes = [...groupByName(tree).values()].flatMap((group) =>
    pairUp(group).filter(
      ([one, other]) =>
        couldBeTwice(one, other) &&
        pointsWithinTree(tree, one, other) >= pointsNeededWithinTree &&
        !isCloseRelative(tree, one, other),
    ),
  );
  const keyOf = (pair: readonly [Person, Person]) =>
    pair
      .map(({ id }) => id)
      .sort()
      .join('|');
  return [
    ...new Map(
      [...namesakes, ...findTwiceInFamilies(tree)].map((pair) => [keyOf(pair), pair]),
    ).values(),
  ];
};

// A name and a year are not enough. Half a parish could be called Jens Hansen, so the dates,
// the place or the family around them have to agree as well.
const findCertainPairs = (mine: FamilyTree, theirs: FamilyTree): readonly Pair[] => {
  const namesakes = groupByName(mine);
  const found = [...groupByName(theirs)].flatMap(([name, group]) =>
    group.flatMap((their) => {
      const likely = (namesakes.get(name) ?? [])
        .map((my) => ({ their, my, likeness: measureLikeness(mine, theirs, { their, my }) ?? 0 }))
        .filter(({ likeness }) => likeness >= pointsNeeded)
        .sort((a, b) => b.likeness - a.likeness);
      return likely.length > 0 && likely[0].likeness !== likely[1]?.likeness ? [likely[0]] : [];
    }),
  );
  return found.sort((a, b) => b.likeness - a.likeness);
};

const pairRelatives = (
  theirPeople: readonly Person[],
  myPeople: readonly Person[],
  yearsApart: number,
): readonly Pair[] => {
  const pairs = theirPeople
    .flatMap((their) =>
      myPeople
        .filter((my) => canBeSame(their, my, yearsApart))
        .map((my) => ({ their, my, points: countPoints(their, my) })),
    )
    .sort((a, b) => b.points - a.points);
  return pairs.filter(
    (pair) =>
      !pairs.some(
        (other) =>
          other !== pair &&
          other.points === pair.points &&
          (other.their === pair.their || other.my === pair.my),
      ),
  );
};

export const matchPeople = (mine: FamilyTree, theirs: FamilyTree): MyIdByTheirId => {
  const matches = new Map<string, string>();
  const taken = new Set<string>();
  const queue: Pair[] = [];
  const isFree = ({ their, my }: Pair) => !matches.has(their.id) && !taken.has(my.id);
  const accept = (pair: Pair) => {
    if (!isFree(pair)) return;
    matches.set(pair.their.id, pair.my.id);
    taken.add(pair.my.id);
    queue.push(pair);
  };

  findCertainPairs(mine, theirs).forEach(accept);
  for (const { their, my } of queue) {
    const [theirRelatives, myRelatives] = [relativesOf(theirs, their), relativesOf(mine, my)];
    for (const kind of relativeKinds) {
      const theirPeople = theirRelatives[kind].filter(({ id }) => !matches.has(id));
      const myPeople = myRelatives[kind].filter(({ id }) => !taken.has(id));
      pairRelatives(theirPeople, myPeople, yearsApartFor[kind]).forEach(accept);
    }
  }
  return matches;
};

const partnerIdsOf = ({ fatherId, motherId }: Family): readonly string[] =>
  [fatherId, motherId].filter((id) => id !== undefined);

const haveSameParents = (their: Family, my: Family, people: MyIdByTheirId): boolean => {
  const paired = partnerIdsOf(their).map((id) => people.get(id));
  const known = partnerIdsOf(my);
  const newcomers = (['fatherId', 'motherId'] as const).filter(
    (slot) => their[slot] && !known.includes(people.get(their[slot]) ?? ''),
  );
  return (
    known.length + newcomers.length <= mostPartners &&
    newcomers.every((slot) => !my[slot] || paired.includes(my[slot]))
  );
};

export const matchFamilies = (
  mine: FamilyTree,
  theirs: FamilyTree,
  people: MyIdByTheirId,
): FamilyPairs => {
  const families = new Map<string, string>();
  const disagreeingFamilies = new Map<string, string>();
  for (const family of theirs.families.values()) {
    const partnerIds = partnerIdsOf(family).map((id) => people.get(id));
    const childIds = family.childIds.map((id) => people.get(id));
    const familyOfChildren = childIds
      .map((id) => mine.families.get(mine.people.get(id ?? '')?.parentFamilyIds[0] ?? ''))
      .find((candidate) => candidate !== undefined);
    if (familyOfChildren) {
      const isAgreed = haveSameParents(family, familyOfChildren, people);
      (isAgreed ? families : disagreeingFamilies).set(family.id, familyOfChildren.id);
      continue;
    }
    const familyOfPartners = (mine.people.get(partnerIds[0] ?? '')?.partnerFamilyIds ?? [])
      .map((id) => mine.families.get(id))
      .find((candidate) => {
        const known = candidate ? partnerIdsOf(candidate) : [];
        return (
          known.length === partnerIds.length &&
          known.every((id) => partnerIds.includes(id)) &&
          (known.length === mostPartners ||
            family.childIds.length === 0 ||
            candidate?.childIds.length === 0)
        );
      });
    if (familyOfPartners) families.set(family.id, familyOfPartners.id);
  }
  return { families, disagreeingFamilies };
};

export const pairTrees = (mine: FamilyTree, theirs: FamilyTree): TreePairs => {
  const people = matchPeople(mine, theirs);
  return { people, ...matchFamilies(mine, theirs, people) };
};
