import { describeYear } from '../dates/functions';
import { FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { nearestTo, withoutDoubt } from '../gazetteer/functions';
import { FoundPlace, PlaceFinder } from '../gazetteer/models';
import { FamilyLine } from '../kinship/types';
import { Bounds, Point } from '../pan-zoom/models';
import { placeKey } from '../text/functions';
import { worldWidth } from '../world-map/constants';
import { project } from '../projection/functions';
import { farAwayFactor, leastBoundsWidth, placesToJudgeBy, shareWorthShowing } from './constants';
import { FamilyMember, FamilyPlace, PlaceMoment } from './models';

interface Spot {
  readonly key: string;
  readonly name: string;
  readonly point: Point | undefined;
  readonly country: string | undefined;
  readonly isRegion: boolean;
}

interface Gathered {
  readonly spot: Spot;
  readonly names: Map<string, number>;
  readonly moments: Map<string, { readonly event: LifeEvent; readonly people: Person[] }>;
  readonly lines: Set<FamilyLine>;
}

const mostCommon = <T>(counts: ReadonlyMap<T, number>): T | undefined =>
  [...counts].sort(([, first], [, second]) => second - first)[0]?.[0];

const count = <T>(counts: Map<T, number>, item: T): void => {
  counts.set(item, (counts.get(item) ?? 0) + 1);
};

const eventsWithPlaces = (person: Person): readonly LifeEvent[] =>
  person.events.filter(({ place }) => place);

// Families often leave out their own country, and only name the others.
export const findHomeCountry = (tree: FamilyTree, finder: PlaceFinder): string | undefined => {
  const places = new Set<string>();
  for (const person of tree.people.values())
    for (const { place } of eventsWithPlaces(person)) places.add(place);
  const step = Math.ceil(places.size / placesToJudgeBy);
  const counts = new Map<string, number>();
  for (const place of [...places].filter((_, index) => index % step === 0)) {
    const country = finder.countryOf(place) ?? finder.find(place, undefined)?.country;
    if (country) count(counts, country);
  }
  return mostCommon(counts);
};

// "Højby" can be one of several. The one closest to where the family is known to have been wins.
const settle = (found: FoundPlace, known: readonly Point[]): Point => {
  if (found.isCertain || known.length === 0) return found;
  return [found, ...found.others]
    .map((point) => ({ point, distance: nearestTo(point, known) }))
    .sort((first, second) => first.distance - second.distance)[0].point;
};

const findSpots = (
  events: readonly LifeEvent[],
  finder: PlaceFinder,
  home: string | undefined,
): ReadonlyMap<string, Spot> => {
  const texts = [...new Set(events.map(({ place }) => place))];
  // The Naboo of a story is not the town on Earth that sounds like it.
  const madeUp = new Set(
    events.filter(({ date }) => date?.era === 'galactic').map(({ place }) => place),
  );
  const found = texts.map((text) => ({
    text,
    place: madeUp.has(text) ? undefined : finder.find(text, home),
  }));
  const known = found.flatMap(({ place }) => (place?.isCertain ? [place] : []));
  return new Map(
    found.map(({ text, place }): readonly [string, Spot] => {
      if (!place) {
        const country = madeUp.has(text) ? undefined : finder.countryOf(text);
        return [
          text,
          {
            key: placeKey(text),
            name: withoutDoubt(text),
            point: undefined,
            country,
            isRegion: false,
          },
        ];
      }
      const { x, y } = settle(place, known);
      const { name, country, isRegion } = place;
      return [text, { key: `${x} ${y}`, name, point: { x, y }, country, isRegion }];
    }),
  );
};

const spotFromFile = (
  { place, position }: LifeEvent,
  country: string | undefined,
): Spot | undefined => {
  if (!position) return undefined;
  const { x, y } = project(position.longitude, position.latitude, worldWidth);
  const point = { x: Math.round(x), y: Math.round(y) };
  const name = withoutDoubt(place).split(',')[0].trim();
  return { key: `${point.x} ${point.y}`, name, point, country, isRegion: false };
};

const compareMoments = (first: PlaceMoment, second: PlaceMoment): number =>
  (first.event.date?.sortValue ?? Infinity) - (second.event.date?.sortValue ?? Infinity) || 0;

const describePlace = ({ spot, names, moments, lines }: Gathered): FamilyPlace => {
  const sorted = [...moments.values()].sort(compareMoments);
  const years = sorted.flatMap(({ event }) => event.date?.year ?? []);
  const [line] = lines;
  return {
    key: spot.key,
    name: mostCommon(names) ?? spot.name,
    point: spot.point,
    country: spot.country,
    isRegion: spot.isRegion,
    moments: sorted,
    personIds: new Set(sorted.flatMap(({ people }) => people.map(({ id }) => id))),
    line: lines.size === 1 ? line : undefined,
    era: sorted.find(({ event }) => event.date)?.event.date?.era ?? 'common',
    firstYear: years[0],
    lastYear: years.at(-1),
  };
};

export const findFamilyPlaces = (
  members: readonly FamilyMember[],
  finder: PlaceFinder,
  home: string | undefined,
): readonly FamilyPlace[] => {
  const events = members.flatMap(({ person }) => eventsWithPlaces(person));
  const spots = findSpots(events, finder, home);
  const gathered = new Map<string, Gathered>();
  for (const { person, line } of members) {
    for (const event of eventsWithPlaces(person)) {
      const named = spots.get(event.place);
      const spot = spotFromFile(event, named?.country) ?? named;
      if (!spot) continue;
      const place = gathered.get(spot.key) ?? {
        spot,
        names: new Map(),
        moments: new Map(),
        lines: new Set(),
      };
      gathered.set(spot.key, place);
      count(place.names, spot.name);
      const moment = place.moments.get(event.key) ?? { event, people: [] };
      place.moments.set(event.key, moment);
      moment.people.push(person);
      if (line) place.lines.add(line);
    }
  }
  return [...gathered.values()]
    .map(describePlace)
    .sort((first, second) => second.personIds.size - first.personIds.size);
};

export const findJourney = (places: readonly FamilyPlace[], personId: string): readonly Point[] =>
  places
    .flatMap(({ point, moments }) =>
      point
        ? moments
            .filter(({ people, event }) => event.date && people.some(({ id }) => id === personId))
            .map(({ event }) => ({ point, when: event.date?.sortValue ?? 0 }))
        : [],
    )
    .sort((first, second) => first.when - second.when)
    .map(({ point }) => point)
    .filter((point, index, points) => point !== points[index - 1]);

const median = (values: readonly number[]): number =>
  [...values].sort((first, second) => first - second)[Math.floor(values.length / 2)] ?? 0;

export const boundsAround = (points: readonly Point[]): Bounds => {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [left, right, top, bottom] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const width = Math.max((right - left) * 1.25, leastBoundsWidth);
  const height = Math.max((bottom - top) * 1.25, leastBoundsWidth / 2);
  return { left: (left + right - width) / 2, top: (top + bottom - height) / 2, width, height };
};

// One emigrant should not make everyone else a dot in the corner. The map starts where most were.
export const findHeartland = (places: readonly FamilyPlace[]): Bounds | undefined => {
  const visits = places.flatMap(({ point, personIds }) =>
    point ? Array.from(personIds, () => point) : [],
  );
  if (visits.length === 0) return undefined;
  const middle = { x: median(visits.map(({ x }) => x)), y: median(visits.map(({ y }) => y)) };
  const distances = visits
    .map((point) => ({ point, distance: nearestTo(middle, [point]) }))
    .sort((first, second) => first.distance - second.distance);
  const reach = distances[Math.floor((distances.length - 1) * shareWorthShowing)].distance;
  return boundsAround(
    distances.filter(({ distance }) => distance <= reach * farAwayFactor).map(({ point }) => point),
  );
};

export const describeYears = ({ era, firstYear, lastYear }: FamilyPlace): string => {
  if (firstYear === undefined || lastYear === undefined) return '';
  const [first, last] = [firstYear, lastYear].map((year) => describeYear(year, era));
  return first === last ? first : `${first}–${last}`;
};
