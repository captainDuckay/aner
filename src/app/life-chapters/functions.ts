import { describeYear } from '../dates/functions';
import { findFamilyPlaces } from '../family-places/functions';
import { FamilyPlace } from '../family-places/models';
import { longestLikelyLifeYears } from '../family-tree/constants';
import { parentsOf, partnershipsOf, siblingsOf } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { listMoments } from '../life-story/functions';
import { LifeMoment } from '../life-story/models';
import { PlaceFacts } from '../place-history/models';
import { unproject } from '../projection/functions';
import { southernJutland } from '../world-events/constants';
import { eventsBetween, isInSouthernJutland } from '../world-events/functions';
import { worldWidth } from '../world-map/constants';
import { birthTags, longestGapYears, passingTags, visitTags, yearsUntilBaptism } from './constants';
import { Chapter, PlaceSources, YearSpan } from './models';

interface PlacedMoment {
  readonly moment: LifeMoment;
  readonly place: FamilyPlace | undefined;
  readonly seenAt: FamilyPlace | undefined;
  readonly isSign: boolean;
}

interface Stay {
  readonly place: FamilyPlace | undefined;
  readonly moments: readonly PlacedMoment[];
}

const yearOf = ({ event }: LifeMoment): number | undefined => event.date?.year;

const familyOf = (tree: FamilyTree, person: Person): readonly Person[] => {
  const { father, mother } = parentsOf(tree, person);
  const partnerships = partnershipsOf(tree, person);
  return [
    person,
    ...[father, mother].flatMap((parent) => parent ?? []),
    ...siblingsOf(tree, person),
    ...partnerships.flatMap(({ partner, children }) => [
      ...(partner ? [partner] : []),
      ...children,
    ]),
  ];
};

const listPlaces = (
  tree: FamilyTree,
  person: Person,
  { finder, homeCountry }: PlaceSources,
): ReadonlyMap<string, FamilyPlace> => {
  const members = [...new Set(familyOf(tree, person))].map((relative) => ({
    person: relative,
    line: undefined,
  }));
  return new Map(
    findFamilyPlaces(members, finder, homeCountry).flatMap((place) =>
      place.moments.map(({ event }) => [event.key, place] as const),
    ),
  );
};

// Where a child was born, its parents were most likely living.
const tellsWhereTheyLived = (
  { relative, event }: LifeMoment,
  childIds: ReadonlySet<string>,
): boolean =>
  relative
    ? childIds.has(relative.id) && birthTags.includes(event.tag)
    : !passingTags.includes(event.tag);

const isVisit = ({ moments }: Stay): boolean =>
  moments.every(({ moment, place }) => !place || visitTags.includes(moment.event.tag));

const joinStays = (stays: readonly Stay[], next: PlacedMoment): readonly Stay[] => {
  const current = stays.at(-1);
  if (!current) return [{ place: next.place, moments: [next] }];
  if (!next.place || next.place.key === current.place?.key) {
    return [...stays.slice(0, -1), { ...current, moments: [...current.moments, next] }];
  }
  const before = stays.at(-2);
  if (!before?.place || !isVisit(current)) {
    return [...stays, { place: next.place, moments: [next] }];
  }
  const stayedHome = { ...before, moments: [...before.moments, ...current.moments] };
  return joinStays([...stays.slice(0, -2), stayedHome], next);
};

const firstYearIn = ({ moments }: Stay): number | undefined =>
  moments.map(({ moment }) => yearOf(moment)).find((year) => year !== undefined);

const lastYearSeenIn = ({ place, moments }: Stay): number | undefined =>
  moments.findLast(
    (entry) => entry.seenAt?.key === place?.key && yearOf(entry.moment) !== undefined,
  )?.moment.event.date?.year;

// A birth without a place says as much as the baptism a few days later.
const withoutEmptyStart = (stays: readonly Stay[]): readonly Stay[] => {
  const [first, second, ...rest] = stays;
  if (!second || first.place) return stays;
  const [from = -Infinity, to = Infinity] = [firstYearIn(first), firstYearIn(second)];
  return to - from <= yearsUntilBaptism
    ? [{ ...second, moments: [...first.moments, ...second.moments] }, ...rest]
    : stays;
};

const mayBeAlive = ({ birth, isDeceased }: Person, thisYear: number): boolean =>
  !isDeceased &&
  birth?.date?.year !== undefined &&
  birth.date.year + longestLikelyLifeYears >= thisYear;

// Without a date of death, life is only told as far as the last sign of it.
const findLastYear = (
  person: Person,
  moments: readonly PlacedMoment[],
  thisYear: number,
): number => {
  if (person.death?.date?.year !== undefined) return person.death.date.year;
  if (mayBeAlive(person, thisYear)) return thisYear;
  return Math.max(
    ...moments.flatMap(({ moment, isSign }) => (isSign ? (yearOf(moment) ?? []) : [])),
  );
};

const isDated = (person: Person, { relative, event }: LifeMoment): boolean =>
  event.date?.year !== undefined ||
  (!relative && (event === person.birth || event === person.death));

const spanOf = (
  stay: Stay,
  next: Stay | undefined,
  lastYear: number,
): { readonly span: YearSpan | undefined; readonly gap: YearSpan | undefined } => {
  const from = firstYearIn(stay);
  if (from === undefined) return { span: undefined, gap: undefined };
  const to = Math.max(from, (next && firstYearIn(next)) ?? lastYear);
  const seen = lastYearSeenIn(stay) ?? from;
  const era = stay.moments.find(({ moment }) => yearOf(moment) !== undefined)?.moment.event.date
    ?.era;
  const span: YearSpan = { from, to, ...(era !== 'common' && { era }) };
  return { span, gap: to - seen > longestGapYears ? { ...span, from: seen } : undefined };
};

const factsAt = (stay: Stay, { history }: PlaceSources): PlaceFacts | undefined => {
  const { place } = stay;
  if (!place?.point || place.isRegion) return undefined;
  const texts = stay.moments
    .filter((entry) => entry.place?.key === place.key)
    .map(({ moment }) => moment.event.place);
  return history.factsAbout(place.point, [...new Set([place.name, ...texts])]);
};

// The parishes on the Danish side of the old border are the ones in Trap Danmark.
const areaOf = (
  { place }: Stay,
  facts: PlaceFacts | undefined,
  country: string | undefined,
): string | undefined =>
  place?.country === 'DK' &&
  place.point &&
  facts &&
  !facts.parish &&
  isInSouthernJutland(unproject(place.point, worldWidth))
    ? southernJutland.code
    : country;

export const describeSpan = ({ era, from, to }: YearSpan): string =>
  from === to ? describeYear(from, era) : `${describeYear(from, era)}–${describeYear(to, era)}`;

export const listChapters = (
  tree: FamilyTree,
  person: Person,
  sources: PlaceSources,
): readonly Chapter[] => {
  const places = listPlaces(tree, person, sources);
  const childIds = new Set(
    partnershipsOf(tree, person).flatMap(({ children }) => children.map(({ id }) => id)),
  );
  const moments = listMoments(tree, person)
    .filter((moment) => isDated(person, moment))
    .map((moment): PlacedMoment => {
      const isTelling = tellsWhereTheyLived(moment, childIds);
      const place = places.get(moment.event.key);
      return {
        moment,
        place: isTelling ? place : undefined,
        seenAt: isTelling || !moment.relative ? place : undefined,
        isSign: isTelling || !moment.relative,
      };
    });
  const lastYear = findLastYear(person, moments, sources.thisYear);
  const stays = withoutEmptyStart(
    moments
      .filter(({ moment, isSign }) => isSign || (yearOf(moment) ?? lastYear) <= lastYear)
      .reduce(joinStays, []),
  );
  const [born = -Infinity, died = Infinity] = [person.birth?.date?.year, person.death?.date?.year];
  const isStillThere = mayBeAlive(person, sources.thisYear);
  const told = new Set<string>();
  let country = stays.find(({ place }) => place?.country)?.place?.country ?? sources.homeCountry;

  return stays.map((stay, index) => {
    const { span, gap } = spanOf(stay, stays[index + 1], lastYear);
    const isLast = index === stays.length - 1;
    const facts = factsAt(stay, sources);
    country = stay.place?.country ?? country;
    const events = (
      span && !span.era ? eventsBetween(span.from, span.to, areaOf(stay, facts, country)) : []
    ).filter(
      ({ id, from, to = from }) =>
        !told.has(id) && from < died && to > born && (isLast || from < (span?.to ?? Infinity)),
    );
    for (const { id } of events) told.add(id);
    return {
      key: `${index} ${stay.place?.key ?? ''}`,
      place: stay.place,
      isReturn: stays
        .slice(0, index)
        .some(({ place }) => place !== undefined && place.key === stay.place?.key),
      span,
      gap: isLast && isStillThere ? undefined : gap,
      moments: stay.moments.map(({ moment }) => moment),
      events,
      facts,
    };
  });
};
