import { placeKey } from '../src/app/text/functions.ts';
import { sights, workKinds } from '../src/app/place-history/constants.ts';
import type { Parish } from '../src/app/place-history/models.ts';
import type { Sight, WorkKind, YearCount } from '../src/app/place-history/types.ts';

export interface TrapEntry {
  readonly name: string;
  readonly page: number;
}

export type TrapFacts = Pick<Parish, 'people' | 'homes' | 'work' | 'animals' | 'sights'>;

const censusYears = [1801, 1840, 1860, 1880, 1890, 1901] as const;
const yearOfWork = 1890;
const fewestPeople = 5;
const mostPeople = 60_000;
const largestStep = 3.5;
const pagesOff = 3;
const pagesOfTown = 40;
const sentenceLength = 230;
const fewestCounts = 3;
const peoplePattern = /Befolkningen|Indbygger(?:an)?tal(?:let)? var|Indbyggernes Antal var/;
const shortestEntry = 200;
const longestEntry = 16_000;

const sightWords: Readonly<Record<Sight, RegExp>> = {
  school: /Skoler?\b|skole\b/,
  inn: /\bKro\b/,
  mill: /Mølle\b|mølle\b/,
  dairy: /[Mm]ejeri\b/,
  hall: /Forsamlingsh/,
  mission: /Missionsh/,
  poorhouse: /Fattigg/,
  brickworks: /Teglv/,
  station: /Jærnbanest|Station\b|Holdepl/,
};

const workWords: Readonly<Record<string, WorkKind>> = {
  immat: 'office',
  jordb: 'farming',
  gartn: 'farming',
  fiske: 'fishing',
  indus: 'craft',
  haand: 'craft',
  hande: 'trade',
  søfar: 'sea',
  skibs: 'sea',
  forsk: 'labour',
  andre: 'labour',
  dagle: 'labour',
  deres: 'means',
  fatti: 'poor',
  almis: 'poor',
};

const readNumber = (text: string): number => Number(text.replace(/[\s.,]/g, ''));

// The scanner often mistakes a figure for the letter that looks like it.
const mendFigures = (text: string): string =>
  text
    .replace(/(?<=\d)S/g, '5')
    .replace(/(?<=\d)[Oo]/g, '0')
    .replace(/(?<=\d)l(?!\p{L})/gu, '1')
    .replace(/(?<=\d )a[it](?= )/g, 'af');

const joinLines = (text: string): string =>
  mendFigures(text)
    .replace(/(\p{L})-\s*\n+\s*(?=\p{Ll})/gu, '$1')
    .replace(/\s+/g, ' ')
    .trim();

const distance = (first: string, second: string): number => {
  let row = Array.from({ length: second.length + 1 }, (_, index) => index);
  for (const [index, letter] of Array.from(first).entries()) {
    const next = [index + 1];
    for (const [place, other] of Array.from(second).entries())
      next.push(
        Math.min(next[place] + 1, row[place + 1] + 1, row[place] + (letter === other ? 0 : 1)),
      );
    row = next;
  }
  return row[second.length];
};

const compact = (name: string): string => placeKey(name).replaceAll(' ', '');

interface Heading {
  readonly key: string;
  readonly start: number;
  readonly page: number;
}

const headingPattern =
  /^ ?([A-ZÆØÅ][\p{L}. -]{1,44}?),? +(?:Sogn|Lands(?:ogn)?|Købstad)\b(?=.{0,140}?(?:omgives|Anneks|Annekset|ligger|bestaar|danner|begrænses|udgør))/gmsu;
const pagePattern = /^ ?(?:(\d{1,4}) .{3,60}Amt\.?|.{3,80}(?:Sogne?|Amt|Herred)\.? (\d{1,4})) ?$/gm;

const readPages = (text: string): readonly (readonly [start: number, page: number])[] => {
  const seen = [...text.matchAll(pagePattern)].map(
    ({ index, 1: left, 2: right }) => [index, Number(left ?? right)] as const,
  );
  return seen.filter(([, page], position) => {
    const near = seen.slice(Math.max(0, position - 4), position + 5);
    return near.filter(([, other]) => Math.abs(other - page) <= 14).length > near.length / 2;
  });
};

const pageAt = (pages: ReturnType<typeof readPages>, start: number): number => {
  const next = pages.findIndex(([position]) => position > start);
  const [before, after] = [pages[next < 0 ? pages.length - 1 : next - 1], pages[next]];
  if (!before || !after) return (before ?? after)?.[1] ?? 0;
  const share = (start - before[0]) / (after[0] - before[0]);
  return before[1] + (after[1] - before[1]) * share;
};

const readHeadings = (text: string, pages: ReturnType<typeof readPages>): readonly Heading[] => {
  return [...text.matchAll(headingPattern)].map(({ index, 1: name }) => ({
    key: compact(name),
    start: index,
    page: pageAt(pages, index),
  }));
};

const readCount = (text: string, year: number): number | undefined => {
  const pattern = new RegExp(
    `${year}(?: i Byen| havde (?:Byen|den|Byerne)| var der)?\\s*[:;,>.]*\\s*(?:i Byen:?\\s*)?(\\d[\\d.,]*)`,
  );
  const [, count] = pattern.exec(text) ?? [];
  return count === undefined ? undefined : readNumber(count);
};

const findPeople = (text: string): readonly YearCount[] => {
  const start = text.search(peoplePattern);
  const villages = text.search(/I Sognet/);
  if (start < 0 || (villages >= 0 && villages < start)) return [];
  const sentence = text.slice(start, start + sentenceLength);
  const counts = censusYears.flatMap((year): readonly YearCount[] => {
    const count = readCount(sentence, year);
    return count !== undefined && count >= fewestPeople && count <= mostPeople
      ? [[year, count]]
      : [];
  });
  const isSteady = counts.every(([, count], index) => {
    const before = counts[index - 1]?.[1] ?? count;
    return count / before < largestStep && before / count < largestStep;
  });
  return isSteady && counts.length >= fewestCounts ? counts : [];
};

// Trap gives everyone in the parish a livelihood, so a table that does not add up was misread.
const findWork = (text: string, people: readonly YearCount[]): TrapFacts['work'] => {
  const total = people.find(([year]) => year === yearOfWork)?.[1];
  const table =
    /Erhverv[^:]{0,20}:(.{20,520}?)(?:Fattigv|Fængsel|Almisse|\. [A-ZÆØÅ]{2}|I Sognet)/.exec(text);
  if (!total || !table) return undefined;
  const counts = new Map<WorkKind, number>();
  const whole = text.slice(table.index, table.index + table[0].length);
  for (const [, count, word] of whole
    .replace(/\([^)]*\)/g, '')
    .matchAll(
      /(\d[\d.,]*)\s*(?:levede\s*)?(?:af|nøde|var[e]?\s*under|under)\s*(?:Haandværk og )?(\p{L}{4,})/gu,
    )) {
    const kind = workWords[word.toLowerCase().slice(0, 5)];
    if (kind) counts.set(kind, (counts.get(kind) ?? 0) + readNumber(count));
  }
  const sum = [...counts.values()].reduce((all, count) => all + count, 0);
  return Math.abs(sum - total) <= Math.max(1, total * 0.01)
    ? workKinds.map((kind) => counts.get(kind) ?? 0)
    : undefined;
};

const findAnimals = (text: string): TrapFacts['animals'] => {
  const herd = /Kreaturhold(?:et)?(?: var)?.{0,18}?(18[89]\d)\s*:?(.{10,170}?)(?:Svin|Geder)/.exec(
    text,
  );
  if (!herd) return undefined;
  const countOf = (word: string): number =>
    readNumber(new RegExp(`(\\d[\\d.,]*)\\s*(?:Stkr\\.\\s*)?${word}`).exec(herd[0])?.[1] ?? '0');
  const [horses, cattle, sheep, pigs] = ['Heste', 'Hornk', 'Faar', 'Svin'].map(countOf);
  return horses > 0 && cattle > 0 ? [Number(herd[1]), horses, cattle, sheep, pigs] : undefined;
};

const findSights = (text: string): TrapFacts['sights'] => {
  const start = text.search(/I Sognet(?: ligge[r]?)?,?:? ?(?:Bye|Kirke|ligg)|I Sognet/);
  if (start < 0) return undefined;
  const end = text.slice(start).search(/Sognekommune|hører under|høre under/);
  const villages = text.slice(start, start + (end > 0 ? end : 1_500));
  return sights.filter((sight) => sightWords[sight].test(villages));
};

const findHomes = (text: string): number | undefined => {
  const homes = readNumber(
    /boede (?:den )?i (\d[\d.,]*) (?:Gaarde|Huse|beb)/.exec(text)?.[1] ?? '0',
  );
  return homes || undefined;
};

const readFacts = (entry: string): TrapFacts => {
  const people = findPeople(entry);
  return {
    people: people.length > 0 ? people : undefined,
    homes: people.length > 0 ? findHomes(entry) : undefined,
    work: findWork(entry, people),
    animals: findAnimals(entry),
    sights: findSights(entry),
  };
};

export interface TrapReader {
  readonly readParish: (entry: TrapEntry) => TrapFacts | undefined;
  readonly readTown: (page: number, nextTown: number) => TrapFacts | undefined;
}

export const createTrapReader = (raw: string): TrapReader => {
  const text = raw.replace(/[ \t]+/g, ' ');
  const pages = readPages(text);
  const headings = readHeadings(text, pages);
  const censuses = [
    ...text.matchAll(/Indbygger(?:an)?tal(?:let)? var|Indbyggernes Antal var/g),
  ].map(({ index }) => ({ start: index, page: pageAt(pages, index) }));

  const readParish = ({ name, page }: TrapEntry): TrapFacts | undefined => {
    const key = compact(name);
    const [best] = headings
      .map((heading) => ({
        ...heading,
        difference: distance(heading.key, key),
        pages: Math.abs(heading.page - page),
      }))
      .filter(
        ({ difference, pages: off }) => difference <= Math.floor(key.length / 4) && off <= pagesOff,
      )
      .sort((first, second) => first.difference - second.difference || first.pages - second.pages);
    if (!best) return undefined;
    const following = headings.find(
      ({ start, key: other }) => start > best.start + shortestEntry && other !== best.key,
    );
    const end = Math.min(following?.start ?? text.length, best.start + longestEntry);
    return readFacts(joinLines(text.slice(best.start, end)));
  };

  const readTown = (page: number, nextTown: number): TrapFacts | undefined => {
    const census = censuses.find(
      (candidate) =>
        candidate.page > page - 1 &&
        candidate.page < Math.min(nextTown, page + pagesOfTown) &&
        findPeople(joinLines(text.slice(candidate.start, candidate.start + sentenceLength * 2)))
          .length > 0,
    );
    return census && readFacts(joinLines(text.slice(census.start, census.start + 4_000)));
  };

  return { readParish, readTown };
};
