import { Point } from '../pan-zoom/models';
import { kmPerUnit } from '../projection/functions';
import { placeKey } from '../text/functions';
import { worldWidth } from '../world-map/constants';
import { placesWithoutFigures, reachKm } from './constants';
import { HistoryFinder, NearStation, Parish, PlaceFacts, PlaceHistory, Station } from './models';

interface Named<Place> {
  readonly key: string;
  readonly place: Place;
}

interface Near<Place> {
  readonly place: Place;
  readonly km: number;
}

interface PlacePart {
  readonly key: string;
  readonly isParish: boolean;
}

const areaWords = /\b(?:amt|herred|county|kommune|region)\b/i;
const parishWords = /sogn|parish/i;

const readEntries = (text: string): readonly string[] => text.split('|').filter(Boolean);

const readStation = (entry: string): Station => {
  const [, name = '', x, y, year] = /^(.*) (\d+) (\d+) (\d+)$/.exec(entry) ?? [];
  return { name, x: Number(x), y: Number(y), year: Number(year) };
};

const listNear = <Place extends Point>(
  point: Point,
  places: readonly Place[],
  reach: number,
): readonly Near<Place>[] => {
  const kmInUnit = kmPerUnit(point, worldWidth);
  return places
    .map((place) => ({
      place,
      km: Math.hypot(place.x - point.x, place.y - point.y) * kmInUnit,
    }))
    .filter(({ km }) => km <= reach)
    .sort((first, second) => first.km - second.km);
};

const splitText = (text: string): readonly PlacePart[] =>
  text
    .split(/[,;()]| i | in | - /)
    .filter((part) => !areaWords.test(part))
    .map((part) => ({
      key: placeKey(part.replace(/(?:dom|land|by|købstads?)sogn\b/i, '')),
      isParish: parishWords.test(part),
    }))
    .filter(({ key }) => key);

// "Varde" is the town, and "Varde Sogn" the farms around it.
const chooseNamed = (
  candidates: readonly Named<Parish>[],
  { key, isParish }: PlacePart,
): Parish | undefined => {
  const called = (matches: (name: string) => boolean): Parish | undefined => {
    const places = candidates.filter((candidate) => matches(candidate.key));
    return (places.find(({ place }) => Boolean(place.isTown) !== isParish) ?? places[0])?.place;
  };
  return called((name) => name === key) ?? called((name) => key.startsWith(`${name} `));
};

// The first station in Haderslev was called "Haderslev Vestbanegård".
export const isCalledAfter = (station: string, place: string): boolean =>
  `${placeKey(station)} `.startsWith(`${placeKey(place)} `);

export const createHistoryFinder = (history: PlaceHistory): HistoryFinder => {
  const keys = new Map(history.parishes.map((parish) => [parish, placeKey(parish.name)]));
  const stations = readEntries(history.stations).map(readStation);

  const findParish = (
    point: Point,
    parts: readonly PlacePart[],
  ): Pick<PlaceFacts, 'parish' | 'isNearby'> => {
    const near = listNear(point, history.parishes, reachKm.named);
    const candidates = near.map(({ place }) => ({ place, key: keys.get(place) ?? '' }));
    const named = parts
      .map((part) => chooseNamed(candidates, part))
      .find((parish) => parish !== undefined);
    if (named) return { parish: named, isNearby: false };
    const isTooLarge = parts.some(({ key }) =>
      placesWithoutFigures.some((name) => key === name || key.startsWith(`${name} `)),
    );
    const nearby = near.find(({ place, km }) => place.people && km <= reachKm.nearby)?.place;
    return isTooLarge || !nearby
      ? { parish: undefined, isNearby: false }
      : { parish: nearby, isNearby: true };
  };

  const findStation = (point: Point, parts: readonly PlacePart[]): NearStation | undefined => {
    const near = listNear(point, stations, reachKm.station).map(({ place, km }) => ({
      ...place,
      km,
    }));
    const own = near.find(({ name }) => parts.some(({ key }) => isCalledAfter(name, key)));
    const [closest] = near;
    return own ?? (closest && closest.km > reachKm.sameTown ? closest : undefined);
  };

  return {
    factsAbout: (point, texts) => {
      const parts = texts.flatMap(splitText);
      return {
        ...findParish(point, parts),
        station: findStation(point, parts),
      };
    },
  };
};
