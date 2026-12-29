import { longestLikelyLifeYears } from '../family-tree/constants';
import { partnershipsOf } from '../family-tree/functions';
import { FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { ancestorsOf, describeGeneration } from '../kinship/functions';
import { Ancestor } from '../kinship/models';
import { Lifeline, LifelineChart } from './models';

type LifeSpan = Pick<Lifeline, 'startYear' | 'endYear' | 'isStartKnown' | 'isEndKnown'>;

const axisStep = 25;
const markSteps = [axisStep, 50, 100, 200, 500];
const longestMarkStep = 1000;
const mostMarks = 10;

const findMarkStep = (years: number): number =>
  markSteps.find((step) => years / step <= mostMarks) ?? longestMarkStep;

const spanOf = (tree: FamilyTree, person: Person, currentYear: number): LifeSpan | undefined => {
  const children = partnershipsOf(tree, person).flatMap((partnership) => partnership.children);
  const yearOf = (event: LifeEvent | undefined): number | undefined =>
    event?.date?.year !== undefined && event.date.year <= currentYear ? event.date.year : undefined;
  const years = [...person.events, ...children.map(({ birth }) => birth)]
    .map(yearOf)
    .filter((year) => year !== undefined);
  if (years.length === 0) return undefined;
  const birthYear = yearOf(person.birth);
  const deathYear = yearOf(person.death);
  const startYear = birthYear ?? Math.min(...years);
  const isLiving = !person.isDeceased && startYear + longestLikelyLifeYears >= currentYear;
  const endYear = deathYear ?? (isLiving ? currentYear : Math.max(...years));
  return {
    startYear,
    endYear: Math.max(startYear, endYear),
    isStartKnown: birthYear !== undefined,
    isEndKnown: deathYear !== undefined || isLiving,
  };
};

const uniquePeople = (ancestors: readonly Ancestor[]): readonly Ancestor[] => [
  ...new Map(
    [...ancestors]
      .sort((a, b) => b.generation - a.generation)
      .map((ancestor) => [ancestor.person.id, ancestor] as const),
  ).values(),
];

export const drawLifelines = (
  tree: FamilyTree,
  start: Person,
  thisYear = new Date().getFullYear(),
): LifelineChart => {
  const ancestors = uniquePeople(ancestorsOf(tree, start));
  const dates = ancestors.flatMap(({ person }) => person.events.flatMap(({ date }) => date ?? []));
  const era = dates.find(({ year }) => year !== undefined)?.era ?? 'common';
  // A story has no today, so it ends with the last thing that happened in it.
  const currentYear =
    era === 'common' ? thisYear : Math.max(...dates.flatMap(({ year }) => year ?? []));
  const spans = ancestors.flatMap((ancestor) => {
    const span = spanOf(tree, ancestor.person, currentYear);
    return span ? [{ ancestor, span }] : [];
  });
  const earliest = Math.min(currentYear, ...spans.map(({ span }) => span.startYear));
  const latest = Math.max(earliest + 1, ...spans.map(({ span }) => span.endYear));
  const markStep = findMarkStep(latest - earliest);
  const firstYear = Math.floor(earliest / axisStep) * axisStep;
  const lastYear = Math.ceil(latest / axisStep) * axisStep;
  const firstMark = Math.ceil(firstYear / markStep) * markStep;
  const toPercent = (year: number): number => ((year - firstYear) / (lastYear - firstYear)) * 100;

  const generations = [...new Set(spans.map(({ ancestor }) => ancestor.generation))].sort(
    (a, b) => a - b,
  );
  return {
    groups: generations.map((generation) => ({
      generation,
      label: describeGeneration(generation),
      lifelines: spans
        .filter(({ ancestor }) => ancestor.generation === generation)
        .sort((a, b) => a.span.startYear - b.span.startYear)
        .map(({ ancestor, span }) => ({
          person: ancestor.person,
          line: ancestor.line,
          ...span,
          left: toPercent(span.startYear),
          width: toPercent(span.endYear) - toPercent(span.startYear),
        })),
    })),
    undated: ancestors
      .filter(({ person }) => !spanOf(tree, person, currentYear))
      .map(({ person }) => person),
    era,
    firstYear,
    lastYear,
    marks: Array.from({ length: Math.floor((lastYear - firstMark) / markStep) + 1 }, (_, index) => {
      const year = firstMark + index * markStep;
      return { year, left: toPercent(year) };
    }),
  };
};

export const isAliveIn = (lifeline: Lifeline, year: number): boolean =>
  year >= lifeline.startYear && year <= lifeline.endYear;
