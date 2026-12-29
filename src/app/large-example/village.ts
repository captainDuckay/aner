import {
  cities,
  estateOwner,
  firstYear,
  firstYearOfFixedSurnames,
  firstYearOfOwnSurnames,
  founderCouples,
  givenNames,
  houseName,
  lastBirthYear,
  lastYearOnRecord,
  occupations,
  ownSurnames,
  parishes,
  peopleCount,
  seed,
  settlements,
} from './constants';
import { Day, Household, Village, Villager } from './models';

type Sex = Villager['sex'];

interface Newborn {
  readonly year: number;
  readonly place: number;
  readonly sex: Sex;
  readonly parents?: Household;
  readonly day?: Pick<Day, 'month' | 'day'>;
  readonly isOfTheHouse?: boolean;
  readonly reaches?: number;
}

const youngestMother = 18;
const youngestHusband = 21;
const oldestMother = 44;
const oldestFather = 66;
const housesFounded = 5;
const mostBirthsInTheHouse = 3;
const oldestToMarryAgain = 48;
const yearsBetweenBirths = 2;
const candidatesConsidered = 24;
const longestMonthInAll = 28;

const firstCity = parishes.length;
const firstSettlement = firstCity + cities.length;

// The same numbers every time, so everyone sees the same family.
const createDice = (start: number) => {
  let state = start;
  const roll = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
  const between = (low: number, high: number): number =>
    low + Math.floor(roll() * (high - low + 1));
  return {
    between,
    happens: (chance: number): boolean => roll() < chance,
    pick: <T>(items: readonly T[]): T => items[Math.floor(roll() * items.length)],
  };
};

const latestFrom = <T extends { readonly from: number }>(periods: readonly T[], year: number): T =>
  periods.findLast(({ from }) => from <= year) ?? periods[0];

const isAlive = ({ died }: Villager, year: number): boolean => !died || died.year > year;

const isWidowed = ({ households }: Villager, year: number): boolean =>
  households.every(({ father, mother, married, divorced }) => {
    if (!married || divorced) return true;
    return Boolean((father && !isAlive(father, year)) || !isAlive(mother, year));
  });

const parentsOf = ({ parents }: Villager): readonly Villager[] =>
  parents ? [parents.father, parents.mother].filter((parent) => parent !== undefined) : [];

const isOfTheHouse = ({ father }: Household): boolean => father?.isOfTheHouse ?? false;

const areParentAndChild = (one: Villager, other: Villager): boolean =>
  parentsOf(one).includes(other) || parentsOf(other).includes(one);

const sharedParents = (one: Villager, other: Villager): number =>
  parentsOf(one).filter((parent) => parentsOf(other).includes(parent)).length;

const isSiblingOfParent = (one: Villager, other: Villager): boolean =>
  parentsOf(one).some((parent) => parent.parents && parent.parents === other.parents);

const areFirstCousins = (one: Villager, other: Villager): boolean =>
  parentsOf(one).some((parent) => isSiblingOfParent(other, parent) && parent !== other) ||
  parentsOf(one).some((parent) =>
    parentsOf(other).some((aunt) => parent.parents && parent.parents === aunt.parents),
  );

const patronymOf = (father: Villager, sex: Sex): string => {
  const stem = father.given.split(' ')[0];
  const genitive = stem.endsWith('s') ? stem : `${stem}s`;
  return `${genitive}${sex === 'male' ? 'en' : 'datter'}`.replace('ssen', 'sen');
};

// Growing until 1890 and getting smaller again, as on many islands.
const birthsWeight = (year: number): number => {
  if (year < 1720) return 45 + (year - firstYear) / 12;
  if (year < 1890) return 55 + (year - 1720) / 4;
  return Math.max(97 - (year - 1890) / 2, 48);
};

export const populateVillage = (): Village => {
  const { between, happens, pick } = createDice(seed);
  const people: Villager[] = [];
  const households: Household[] = [];
  const waiting = new Map<number, Villager[]>();
  const couples = new Set<Household>();

  const anyDay = (year: number): Day => ({
    year,
    month: between(0, 11),
    day: between(1, longestMonthInAll),
  });

  const lifeInYears = (year: number): number => {
    const diesAsChild = year < 1850 ? 0.34 : year < 1920 ? 0.2 : 0.015;
    if (happens(diesAsChild)) return happens(0.6) ? 0 : between(1, 12);
    if (happens(year < 1900 ? 0.22 : 0.05)) return between(16, 50);
    return year < 1900 ? between(48, 88) : between(62, 97);
  };

  const nameChild = ({ year, sex, parents }: Newborn): string => {
    const names = latestFrom(givenNames, year)[sex];
    const siblings = parents?.children ?? [];
    const taken = new Set(
      siblings.filter((child) => isAlive(child, year)).map(({ given }) => given.split(' ')[0]),
    );
    const grandparents = [parents?.father, parents?.mother]
      .flatMap((parent) => (parent ? parentsOf(parent) : []))
      .filter((grandparent) => grandparent.sex === sex)
      .map(({ given }) => given.split(' ')[0]);
    const lost = siblings
      .filter((child) => child.sex === sex && !isAlive(child, year))
      .map(({ given }) => given.split(' ')[0]);
    const inherited =
      year < 1900 ? [...lost, ...grandparents].find((name) => !taken.has(name)) : undefined;
    const free = names.filter((name) => !taken.has(name));
    const first = inherited ?? pick(free);
    const isDoubled = year > 1780 && happens(0.45);
    const second = pick(free);
    return isDoubled && second !== first ? `${first} ${second}` : first;
  };

  const nameFamily = ({ year, sex, parents, isOfTheHouse }: Newborn): string => {
    if (isOfTheHouse) return houseName;
    const parent = parents?.father ?? parents?.mother;
    if (!parent) {
      if (year >= firstYearOfOwnSurnames) return pick(ownSurnames);
      const name = pick(latestFrom(givenNames, year).male);
      return patronymOf({ given: name } as Villager, sex);
    }
    if (year < firstYearOfFixedSurnames && parents?.father) return patronymOf(parent, sex);
    if (year >= firstYearOfOwnSurnames && happens(0.05)) return pick(ownSurnames);
    return parent.surname.replace(/datter$/, 'en');
  };

  const queue = (person: Villager, year: number): void => {
    const group = waiting.get(year);
    if (group) group.push(person);
    else waiting.set(year, [person]);
  };

  const beBorn = (newborn: Newborn): Villager => {
    const { year, place, sex, parents, isOfTheHouse = false, reaches = 0 } = newborn;
    const born = { ...anyDay(year), ...newborn.day };
    const age = Math.max(lifeInYears(year), reaches);
    const died = age === 0 ? { ...born, year: year + 1, month: 0, day: 1 } : anyDay(year + age);
    const isStayingSingle = happens(isOfTheHouse ? 0.06 : 0.14);
    const person: Villager = {
      id: `I${people.length + 1}`,
      given: nameChild(newborn),
      surname: nameFamily(newborn),
      sex,
      born,
      birthPlace: place,
      died: died.year > lastYearOnRecord ? undefined : died,
      parents,
      isOfTheHouse,
      weddingYear: year + (sex === 'male' ? between(22, 34) : between(19, 30)),
      households: [],
      place,
      emigrated: undefined,
      occupation: undefined,
    };
    people.push(person);
    parents?.children.push(person);
    if (!isStayingSingle && age > person.weddingYear - year) queue(person, person.weddingYear);
    if (age > 25 && (sex === 'male' || year > 1930) && happens(0.75)) {
      person.occupation = isOfTheHouse
        ? estateOwner
        : pick(latestFrom(occupations, year + 25).names);
    }
    return person;
  };

  const settle = (
    father: Villager | undefined,
    mother: Villager,
    married: Day | undefined,
  ): Household => {
    const household: Household = {
      id: `F${households.length + 1}`,
      father,
      mother,
      married,
      children: [],
      divorced: undefined,
    };
    households.push(household);
    father?.households.push(household);
    mother.households.push(household);
    return household;
  };

  const suits = (woman: Villager, man: Villager): boolean => {
    if (areParentAndChild(woman, man) || sharedParents(woman, man) > 1) return false;
    if (sharedParents(woman, man) === 1) return happens(0.4);
    if (isSiblingOfParent(woman, man) || isSiblingOfParent(man, woman)) {
      return happens(woman.isOfTheHouse && man.isOfTheHouse ? 0.7 : 0.05);
    }
    return true;
  };

  const attraction = (woman: Villager, man: Villager): number => {
    const isNeighbour = woman.place === man.place;
    const areBothOfTheHouse = woman.isOfTheHouse && man.isOfTheHouse;
    const isBrotherInLaw = woman.households.some(({ father }) =>
      father ? father !== man && sharedParents(father, man) === 2 : false,
    );
    return (
      (isNeighbour ? 6 : 0) +
      (areBothOfTheHouse ? 14 : 0) +
      (isBrotherInLaw ? 8 : 0) +
      (areBothOfTheHouse && isSiblingOfParent(woman, man) ? 7 : 0) +
      (areFirstCousins(woman, man) ? 2 : 0) -
      Math.abs(woman.born.year - man.born.year) / 5 +
      between(0, 4)
    );
  };

  // The house looks among its own first, also at those who had not thought of marrying yet.
  const findKin = (year: number): readonly Villager[] =>
    [...waiting.values()]
      .flat()
      .filter(
        ({ sex, isOfTheHouse, born }) =>
          sex === 'male' && isOfTheHouse && year - born.year >= youngestHusband,
      )
      .filter((man) => isAlive(man, year) && isWidowed(man, year));

  const holdWeddings = (year: number): void => {
    const free = (waiting.get(year) ?? []).filter(
      (person) => isAlive(person, year) && isWidowed(person, year),
    );
    waiting.delete(year);
    const men = new Set(free.filter(({ sex }) => sex === 'male'));
    const women = free.filter(({ sex }) => sex === 'female');
    for (const woman of women) {
      const oversea = woman.place >= firstSettlement;
      const kin = woman.isOfTheHouse ? findKin(year) : [];
      const [husband] = [...new Set([...kin, ...men])]
        .filter((man) => man.place >= firstSettlement === oversea)
        .filter((man) => suits(woman, man))
        .slice(0, candidatesConsidered * 4)
        .map((man) => ({ man, score: attraction(woman, man) }))
        .sort((a, b) => b.score - a.score);
      if (!husband) continue;
      men.delete(husband.man);
      const household = settle(husband.man, woman, anyDay(year));
      woman.place = husband.man.place;
      couples.add(household);
    }
    const left = [...men, ...women.filter((woman) => isWidowed(woman, year))];
    for (const person of left) if (year - person.born.year < 40) queue(person, year + 1);
  };

  const endMarriages = (year: number): void => {
    for (const household of couples) {
      const { father, mother } = household;
      const isOver = !isAlive(mother, year) || Boolean(father && !isAlive(father, year));
      const isDivorcing = !isOver && year > 1960 && happens(0.012);
      if (isDivorcing) household.divorced = anyDay(year);
      if (!isOver && !isDivorcing) {
        if (year - mother.born.year > oldestMother) couples.delete(household);
        continue;
      }
      couples.delete(household);
      for (const partner of [father, mother]) {
        const isYoungEnough = partner && year - partner.born.year < oldestToMarryAgain;
        if (isYoungEnough && isAlive(partner, year + 2) && happens(0.65)) queue(partner, year + 2);
      }
    }
  };

  const canHaveChild = ({ father, mother, married, children }: Household, year: number) => {
    const age = year - mother.born.year;
    const latest = children.at(-1)?.born.year ?? 0;
    return (
      age >= youngestMother &&
      age <= oldestMother &&
      isAlive(mother, year) &&
      (!father || (isAlive(father, year) && year - father.born.year <= oldestFather)) &&
      (married?.year ?? 0) < year &&
      year - latest >= yearsBetweenBirths
    );
  };

  const haveChildren = (household: Household, year: number, limit: number): number => {
    const { father, mother } = household;
    const isTwins = limit > 1 && happens(0.012);
    const { month, day } = anyDay(year);
    for (let index = 0; index < (isTwins ? 2 : 1); index++) {
      beBorn({
        year,
        place: mother.place,
        sex: happens(0.51) ? 'male' : 'female',
        parents: household,
        day: { month, day },
        isOfTheHouse: father?.isOfTheHouse && household.married !== undefined,
      });
    }
    return isTwins ? 2 : 1;
  };

  const moveAway = (year: number): void => {
    const [chance, first, last] =
      year >= 1868 && year <= 1914
        ? [0.05, firstSettlement, firstSettlement + settlements.length - 1]
        : [0.12, firstCity, firstSettlement - 1];
    if (year < 1868 || (year > 1914 && year < 1950)) return;
    for (const person of waiting.get(year + 1) ?? []) {
      if (person.place >= firstCity || person.isOfTheHouse || !isAlive(person, year)) continue;
      if (!happens(chance)) continue;
      person.place = between(first, last);
      if (first === firstSettlement) person.emigrated = anyDay(year);
    }
  };

  const foundVillage = (): void => {
    for (let index = 0; index < founderCouples; index++) {
      const place = index % parishes.length;
      const isOfTheHouse = index < housesFounded;
      const [man, woman] = (['male', 'female'] as const).map((sex) =>
        beBorn({
          year: firstYear - between(22, 40),
          place,
          sex,
          isOfTheHouse: isOfTheHouse && sex === 'male',
          reaches: 50,
        }),
      );
      couples.add(settle(man, woman, anyDay(firstYear - 1)));
    }
    waiting.clear();
  };

  const yearsOfBirths = Array.from(
    { length: lastBirthYear - firstYear + 1 },
    (_, index) => firstYear + index,
  );
  const weightOfAll = yearsOfBirths.reduce((sum, year) => sum + birthsWeight(year), 0);

  foundVillage();
  let weightSoFar = 0;
  for (const year of yearsOfBirths) {
    endMarriages(year);
    moveAway(year);
    holdWeddings(year);
    weightSoFar += birthsWeight(year);
    const target = Math.round(
      2 * founderCouples + ((peopleCount - 2 * founderCouples) * weightSoFar) / weightOfAll,
    );
    if (year < 1900 && happens(0.5)) {
      const newcomer = beBorn({
        year: year - 22,
        place: between(0, parishes.length - 1),
        sex: happens(0.5) ? 'male' : 'female',
        reaches: 45,
      });
      waiting.get(newcomer.weddingYear)?.pop();
      queue(newcomer, year + 1);
    }
    const able = [...couples].filter((household) => canHaveChild(household, year));
    const ready = able.filter((household) => !isOfTheHouse(household));
    const readyInTheHouse = able.filter(isOfTheHouse);
    const birthsInTheHouse = Math.min(between(0, mostBirthsInTheHouse), readyInTheHouse.length);
    for (const household of readyInTheHouse.slice(0, birthsInTheHouse)) {
      haveChildren(household, year, 1);
    }
    while (people.length < target && ready.length > 0) {
      const index = between(0, ready.length - 1);
      const household = ready[index];
      const isOutsideMarriage = happens(0.03);
      if (isOutsideMarriage) {
        const mothers = (waiting.get(year + 1) ?? []).filter(
          ({ sex, born, isOfTheHouse }) =>
            sex === 'female' && year - born.year >= youngestMother && !isOfTheHouse,
        );
        if (mothers.length > 0) {
          const mother = pick(mothers);
          const isNamed = household.father && !areParentAndChild(mother, household.father);
          const isRelated = household.father && sharedParents(mother, household.father) > 0;
          const father = isNamed && !isRelated && happens(0.7) ? household.father : undefined;
          haveChildren(settle(father, mother, undefined), year, 1);
          continue;
        }
      }
      ready.splice(index, 1);
      haveChildren(household, year, target - people.length);
    }
  }
  return { people, households };
};
