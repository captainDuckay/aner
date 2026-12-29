import { translate } from '../language/functions';
import { readOtherDate } from '../other-calendars/functions';
import { normaliseForSearch } from '../text/functions';
import { monthCodes, monthLabels, monthNames, qualifierWords, yearsAroundAbout } from './constants';
import { CalendarDay, GedcomDate, WrittenDate } from './models';
import { DateForm, DateSpan, Era } from './types';

interface SingleDate {
  readonly text: string;
  readonly yearText: string;
  readonly form: DateForm;
  readonly era: Era;
  readonly year: number;
  readonly sortValue: number;
  readonly span: DateSpan;
}

const daysPerMonthSlot = 32;
const lastDayInSlot = 31;
const shortestMonthName = 3;
const undated: Omit<GedcomDate, 'text' | 'shortText'> = {
  form: 'phrase',
  era: 'common',
  year: undefined,
  sortValue: Number.POSITIVE_INFINITY,
  span: undefined,
};

interface EraYear {
  readonly era: Era;
  readonly year: number;
}

const eraEndingPattern = /(\d) ?(B\.?C\.?(?:E\.?)?|BBY|ABY)$/i;
const galacticPattern = /\d ?(?:BBY|ABY)\b/i;

// There is no year 0 between 1 BC and the year 1, but the Battle of Yavin was in year 0.
const countYears = (written: number, ending: string): EraYear => {
  const word = ending.toUpperCase();
  if (word === 'ABY') return { era: 'galactic', year: written };
  if (word === 'BBY') return { era: 'galactic', year: 0 - written };
  return { era: 'common', year: word ? 1 - written : written };
};

export const describeYear = (year: number, era: Era = 'common'): string => {
  if (era === 'galactic') return year < 0 ? `${-year} BBY` : `${year} ABY`;
  return year > 0 ? String(year) : translate('dates.beforeChrist', { year: 1 - year });
};

const positionOf = (year: number, month: number, day: number): number =>
  year + (month + day / daysPerMonthSlot) / monthCodes.length;

export const readDay = ({ form, year, sortValue }: GedcomDate): CalendarDay | undefined => {
  if (form !== 'day' || year === undefined) return undefined;
  const slots = (sortValue - year) * monthCodes.length;
  const month = Math.floor(slots + 1 / (2 * daysPerMonthSlot));
  return { month, day: Math.round((slots - month) * daysPerMonthSlot) };
};

const describeDate = (day: number, month: string, year: string): string => {
  if (day) return translate('dates.dayMonthYear', { day, month, year });
  return month ? translate('dates.text', { month, year }) : year;
};

const positionOfDate = (date: Date): number =>
  positionOf(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

const parseOtherDate = (value: string): SingleDate | undefined => {
  const found = readOtherDate(value);
  if (!found) return undefined;
  const { label, hasDay, first, last } = found;
  const [year, start] = [first.getUTCFullYear(), positionOfDate(first)];
  const month = translate(monthLabels[first.getUTCMonth()]);
  const date = describeDate(hasDay ? first.getUTCDate() : 0, hasDay ? month : '', String(year));
  return {
    text: translate('dates.otherCalendar', { date, label }),
    yearText: String(year),
    era: 'common',
    form: hasDay ? 'day' : 'month',
    year,
    sortValue: start,
    span: [start, positionOfDate(last)],
  };
};

const parseSingleDate = (value: string): SingleDate | undefined => {
  const [, , ending = ''] = eraEndingPattern.exec(value.trim()) ?? [];
  const pattern = ending
    ? /^(?:(\d{1,2}) )?(?:([A-Z]{3}) )?(\d{1,5})$/i
    : /^(?:(\d{1,2}) )?(?:([A-Z]{3}) )?(\d{3,4})(?:\/\d{2,4})?$/i;
  const match = pattern.exec(value.trim().replace(eraEndingPattern, '$1'));
  if (!match) return parseOtherDate(value.trim());
  const [, day, monthName, writtenYear] = match;
  const month = monthName ? monthCodes.indexOf(monthName.toUpperCase()) : 0;
  if (month < 0) return parseOtherDate(value.trim());
  if (day && !monthName) return undefined;
  const { era, year } = countYears(Number(writtenYear), ending);
  const yearText = ending ? describeYear(year, era) : writtenYear;
  const sortValue = positionOf(year, month, Number(day ?? 0));
  const lastMonth = monthName ? month : monthCodes.length - 1;
  return {
    text: describeDate(Number(day ?? 0), monthName ? translate(monthLabels[month]) : '', yearText),
    yearText: ending ? yearText : String(year),
    era,
    form: day ? 'day' : monthName ? 'month' : 'year',
    year,
    sortValue,
    span: [sortValue, day ? sortValue : positionOf(year, lastMonth, lastDayInSlot)],
  };
};

interface DatePrefix {
  readonly long: (date: string) => string;
  readonly short?: (year: string) => string;
  readonly widen: (span: DateSpan) => DateSpan;
}

const about: DatePrefix = {
  long: (date) => translate('dates.about', { date }),
  short: (year) => translate('dates.aboutShort', { year }),
  widen: ([start, end]) => [start - yearsAroundAbout, end + yearsAroundAbout],
};
const untilThen = ([, end]: DateSpan): DateSpan => [Number.NEGATIVE_INFINITY, end];
const sinceThen = ([start]: DateSpan): DateSpan => [start, Number.POSITIVE_INFINITY];

const datePrefixes: Readonly<Record<string, DatePrefix>> = {
  ABT: about,
  CAL: about,
  EST: about,
  INT: about,
  BEF: { long: (date) => translate('dates.before', { date }), widen: untilThen },
  AFT: { long: (date) => translate('dates.after', { date }), widen: sinceThen },
  FROM: { long: (date) => translate('dates.from', { date }), widen: sinceThen },
  TO: { long: (date) => translate('dates.until', { date }), widen: untilThen },
};

const parseCalendarDate = (raw: string): GedcomDate => {
  const exact = parseSingleDate(raw);
  if (exact) return { ...exact, shortText: exact.yearText };

  const [, start = '', ...ends] = /^(BET|FROM) (.+?) (?:AND|TO) (.+)$/i.exec(raw) ?? [];
  const [from, to] = ends.map(parseSingleDate);
  if (from && to) {
    return {
      ...from,
      text:
        start.toUpperCase() === 'FROM'
          ? translate('dates.fromTo', { start: from.text, end: to.text })
          : `${from.text} – ${to.text}`,
      form: start.toUpperCase() === 'FROM' ? 'qualified' : 'between',
      shortText: from.year === to.year ? from.yearText : `${from.yearText}–${to.yearText}`,
      span: [from.span[0], to.span[1]],
    };
  }

  const [, keyword = '', rest = ''] = /^([A-Z]+)\.? (.+?)(?: \(.*\))?$/i.exec(raw) ?? [];
  const prefix = datePrefixes[keyword.toUpperCase()];
  const qualified = prefix && parseSingleDate(rest);
  if (qualified) {
    return {
      ...qualified,
      text: prefix.long(qualified.text),
      shortText: (prefix.short ?? prefix.long)(qualified.yearText),
      form: 'qualified',
      span: prefix.widen(qualified.span),
    };
  }

  const text = raw.replace(/^\((.*)\)$/s, '$1');
  // GEDCOM only knows the calendars of this world, so other dates are kept as a phrase.
  if (text !== raw && galacticPattern.test(text)) return parseCalendarDate(text);
  const year = /(?<!\d)\d{4}(?!\d)/.exec(text)?.[0];
  return year
    ? {
        text,
        shortText: about.short?.(year) ?? year,
        form: 'phrase',
        era: 'common',
        year: Number(year),
        sortValue: Number(year),
        span: about.widen([Number(year), Number(year) + 1]),
      }
    : { ...undated, text, shortText: text };
};

const calendarPattern = /@#D([A-Z ]+)@ ?|\b(GREGORIAN|JULIAN|FRENCH_R|HEBREW) (?=[A-Z0-9])/gi;

export const parseDate = (value: string): GedcomDate | undefined => {
  const raw = value.trim();
  if (!raw) return undefined;
  const date = parseCalendarDate(raw.replace(calendarPattern, '').trim());
  return /JULIAN/i.test(raw)
    ? { ...date, text: translate('dates.julian', { date: date.text }) }
    : date;
};

const findMonth = (word: string): number =>
  word.length < shortestMonthName
    ? -1
    : monthNames.findIndex((names) => names.some((name) => name.startsWith(word)));

const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

const writeParts = (year: string, month?: number, day?: string): string | undefined => {
  if (month === undefined) return year;
  if (month < 0 || month >= monthCodes.length) return undefined;
  const label = monthCodes[month];
  if (day === undefined) return `${label} ${year}`;
  const isRealDay = Number(day) >= 1 && Number(day) <= daysInMonth(Number(year), month);
  return isRealDay ? `${Number(day)} ${label} ${year}` : undefined;
};

const writeNumericDate = (first: string, second: string, year: string): string | undefined =>
  writeParts(year, Number(second) - 1, first) ?? writeParts(year, Number(first) - 1, second);

type DateReader = (...parts: string[]) => string | undefined;

const dateReaders: readonly (readonly [RegExp, DateReader])[] = [
  [/^(\d{3,4})$/, (year) => writeParts(year)],
  [/^(\d{1,4}) ?(?:bce?|f ?kr)$/, (year) => `${year} B.C.`],
  [/^(\d{1,5}) ?([ab]by)$/, (year, ending) => `${year} ${ending.toUpperCase()}`],
  [/^(\d{4})-(\d{1,2})-(\d{1,2})$/, (year, month, day) => writeParts(year, Number(month) - 1, day)],
  [/^(\d{1,2})[./ -]+(\d{1,2})[./ -]+(\d{4})$/, writeNumericDate],
  [/^(\d{1,2})[./-](\d{4})$/, (month, year) => writeParts(year, Number(month) - 1)],
  [
    /^(\d{1,2})[ -]?([a-z]+)[ -]?(\d{3,4})$/,
    (day, month, year) => writeParts(year, findMonth(month), day),
  ],
  [/^([a-z]+) (\d{1,2}) (\d{3,4})$/, (month, day, year) => writeParts(year, findMonth(month), day)],
  [/^([a-z]+) (\d{3,4})$/, (month, year) => writeParts(year, findMonth(month))],
];

const writeSingleDate = (text: string): string | undefined => {
  const tidy = text
    .replace(/(\d)(?:st|nd|rd|th)\b/g, '$1')
    .replace(/(\d)\.(?= ?[a-z])/g, '$1 ')
    .replace(/([a-z])\./g, '$1')
    .replaceAll(',', ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [pattern, read] of dateReaders) {
    const match = pattern.exec(tidy);
    if (match) return read(...match.slice(1));
  }
  return undefined;
};

const writeRange = (text: string): string | undefined => {
  const years = /^(\d{3,4}) ?[-–] ?(\d{3,4})$/.exec(text);
  const period = /^(?:from|fra|von|fran) (.+?) (?:to|til|bis|till) (.+)$/.exec(text);
  const between =
    /^(?:between|bet|mellem|mellom|mellan|zwischen) (.+?) (?:and|og|och|und|to) (.+)$/.exec(text) ??
    /^(.+?) [-–] (.+)$/.exec(text);
  const [, from = '', to = ''] = years ?? period ?? between ?? [];
  const [start, end] = [writeSingleDate(from), writeSingleDate(to)];
  if (!start || !end) return undefined;
  return period ? `FROM ${start} TO ${end}` : `BET ${start} AND ${end}`;
};

const writeQualified = (text: string): string | undefined => {
  const [, word = '', rest = ''] = /^([a-z]+)\.? ?(.+)$/.exec(text) ?? [];
  const qualifier = Object.keys(qualifierWords).find((key) => qualifierWords[key].includes(word));
  const date = qualifier && writeSingleDate(rest);
  return date ? `${qualifier} ${date}` : undefined;
};

export const interpretDate = (input: string): WrittenDate => {
  const typed = input.trim().replace(/\s+/g, ' ');
  if (!typed) return { value: '', text: '', isUnderstood: true };
  const text = normaliseForSearch(typed);
  const written = writeSingleDate(text) ?? writeRange(text) ?? writeQualified(text);
  const value = written && galacticPattern.test(written) ? `(${written})` : written;
  return value
    ? { value, text: parseDate(value)?.text ?? '', isUnderstood: true }
    : { value: `(${typed.replace(/^\((.*)\)$/, '$1')})`, text: typed, isUnderstood: false };
};
