import { currentLocale, joinInWords, translate } from '../language/functions';
import { YearSpan } from '../life-chapters/models';
import { workKinds, yearOfSights, yearOfWork } from '../place-history/constants';
import { isCalledAfter } from '../place-history/functions';
import { Parish, PlaceFacts, Station } from '../place-history/models';
import { YearCount } from '../place-history/types';
import {
  longestWaitForRailwayYears,
  mostKindsOfWork,
  reachOfCountsYears,
  reachOfFiguresYears,
  sightNames,
  smallestShareOfWork,
  workNames,
} from './constants';
import { Bar, Resident } from './models';

const wholePercent = 100;

const inFigures = (count: number): string => count.toLocaleString(currentLocale());

const isNear = ({ from, to }: YearSpan, year: number, reach: number): boolean =>
  from - reach <= year && year <= to + reach;

const countsNear = (parish: Parish, span: YearSpan): readonly YearCount[] =>
  parish.people?.some(([year]) => isNear(span, year, reachOfCountsYears)) ? parish.people : [];

const closestTo = (counts: readonly YearCount[], wanted: number): YearCount | undefined =>
  [...counts].sort(([first], [second]) => Math.abs(first - wanted) - Math.abs(second - wanted))[0];

const tellPeople = (parish: Parish, span: YearSpan): string => {
  const closest = closestTo(countsNear(parish, span), span.from);
  if (!closest) return '';
  const [year, count] = closest;
  const isLatest = year === parish.people?.at(-1)?.[0];
  const values = { year, place: parish.name, count: inFigures(count) };
  if (parish.isTown) return translate('placeFacts.peopleInTown', values);
  return parish.homes && isLatest
    ? translate('placeFacts.peopleInHomes', { ...values, homes: inFigures(parish.homes) })
    : translate('placeFacts.peopleInParish', values);
};

const tellAnimals = ({ animals }: Parish): string => {
  if (!animals) return '';
  const [year, horses, cattle, sheep, pigs] = animals;
  return translate('placeFacts.animals', {
    year,
    horses: inFigures(horses),
    cattle: inFigures(cattle),
    sheep: inFigures(sheep),
    pigs: inFigures(pigs),
  });
};

const tellSights = ({ sights = [] }: Parish): string =>
  sights.length > 0
    ? translate('placeFacts.sights', {
        year: yearOfSights,
        sights: joinInWords(sights.map((sight) => translate(sightNames[sight]))),
      })
    : '';

const tellWhenItCame = (year: number, { name, birthYear }: Resident): string => {
  if (birthYear === undefined) return '';
  const age = year - birthYear;
  if (age === 0) return translate('placeFacts.yearOfBirth', { name });
  return age > 0
    ? translate('placeFacts.whenAged', { name, age })
    : translate('counts.yearsBeforeBirth', { name, count: -age });
};

const tellStation = (
  station: Station,
  names: readonly string[],
  span: YearSpan,
  resident: Resident,
): string => {
  const { name, year } = station;
  if (year > span.to || year < span.from - longestWaitForRailwayYears) return '';
  const values = { year, when: tellWhenItCame(year, resident) };
  const place = names.find((candidate) => isCalledAfter(name, candidate));
  return place
    ? translate('placeFacts.railwayCame', { ...values, place })
    : translate('placeFacts.nearestStation', { ...values, station: name });
};

export const tellPlace = (
  { parish, isNearby, station }: PlaceFacts,
  placeName: string,
  span: YearSpan,
  resident: Resident,
): readonly string[] => {
  const people = parish ? tellPeople(parish, span) : '';
  const hasFigures = isNear(span, yearOfWork, reachOfFiguresYears);
  const figures = parish && hasFigures ? [tellAnimals(parish), tellSights(parish)] : [];
  const told = [people, ...figures].filter(Boolean);
  const names = [...(parish && !isNearby ? [parish.name] : []), placeName];
  return [
    ...(parish && isNearby && told.length > 0
      ? [translate('placeFacts.closestParish', { place: parish.name })]
      : []),
    ...told,
    ...(station ? [tellStation(station, names, span, resident)] : []),
  ].filter(Boolean);
};

export const countPeople = ({ parish }: PlaceFacts, span: YearSpan): readonly Bar[] => {
  const counts = parish ? countsNear(parish, span) : [];
  const most = Math.max(...counts.map(([, count]) => count));
  return counts.map(([year, count]) => ({
    label: String(year),
    share: (count / most) * wholePercent,
    value: inFigures(count),
  }));
};

export const countWork = ({ parish }: PlaceFacts, span: YearSpan): readonly Bar[] => {
  const work = isNear(span, yearOfWork, reachOfFiguresYears) ? (parish?.work ?? []) : [];
  const total = work.reduce((sum, count) => sum + count, 0);
  return workKinds
    .map((kind, index) => ({ kind, share: (work[index] ?? 0) / total }))
    .filter(({ share }) => share >= smallestShareOfWork)
    .sort((first, second) => second.share - first.share)
    .slice(0, mostKindsOfWork)
    .map(({ kind, share }) => ({
      label: translate(workNames[kind]),
      share: share * wholePercent,
      value: share.toLocaleString(currentLocale(), { style: 'percent' }),
    }));
};
