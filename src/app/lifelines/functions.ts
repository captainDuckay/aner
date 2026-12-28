import { longestLikelyLifeYears } from '../family-tree/constants';
import { partnershipsOf } from '../family-tree/functions';
import { FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { ancestorsOf, describeGeneration } from '../kinship/functions';
import { Ancestor } from '../kinship/models';
import { Lifeline, LifelineChart } from './models';

type LifeSpan = Pick<Lifeline, 'startYear' | 'endYear' | 'isStartKnown' | 'isEndKnown'>;

const yearsPerMark = 25;
const longSpanYears = 250;
const yearsPerMarkInLongSpan = 50;

const datedYears = (events: readonly (LifeEvent | undefined)[]): readonly number[] =>
  events.flatMap((event) => (event?.date?.year === undefined ? [] : [event.date.year]));

const spanOf = (tree: FamilyTree, person: Person, currentYear: number): LifeSpan | undefined => {
  const children = partnershipsOf(tree, person).flatMap((partnership) => partnership.children);
  const years = datedYears([...person.events, ...children.map(({ birth }) => birth)]);
  if (years.length === 0) return undefined;
  const birthYear = person.birth?.date?.year;
  const deathYear = person.death?.date?.year;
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
  currentYear = new Date().getFullYear(),
): LifelineChart => {
  const ancestors = uniquePeople(ancestorsOf(tree, start));
  const spans = ancestors.flatMap((ancestor) => {
    const span = spanOf(tree, ancestor.person, currentYear);
    return span ? [{ ancestor, span }] : [];
  });
  const earliest = Math.min(currentYear, ...spans.map(({ span }) => span.startYear));
  const latest = Math.max(earliest + 1, ...spans.map(({ span }) => span.endYear));
  const markStep = latest - earliest > longSpanYears ? yearsPerMarkInLongSpan : yearsPerMark;
  const firstYear = Math.floor(earliest / markStep) * markStep;
  const lastYear = Math.ceil(latest / markStep) * markStep;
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
    firstYear,
    lastYear,
    marks: Array.from({ length: (lastYear - firstYear) / markStep + 1 }, (_, index) => {
      const year = firstYear + index * markStep;
      return { year, left: toPercent(year) };
    }),
  };
};

export const isAliveIn = (lifeline: Lifeline, year: number): boolean =>
  year >= lifeline.startYear && year <= lifeline.endYear;
