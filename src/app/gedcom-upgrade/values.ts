import { interpretDate, parseDate } from '../dates/functions';
import { writeModernDate } from '../gedcom-versions/functions';
import { createRecord } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { isOnline, typeOf } from '../photos/functions';
import { ageWords, languageCodes, months } from './constants';

export interface Told {
  readonly value: string;
  readonly phrase?: string;
}

const inCalendar = (names: string, monthCodes: readonly string[], ending = ''): string =>
  `${names}(?:(?:\\d+ )?(?:${monthCodes.join('|')}) )?\\d+${ending}`;

const day = `(?:${[
  inCalendar('(?:GREGORIAN |JULIAN )?', months['GREGORIAN'], '(?: BCE)?'),
  inCalendar('FRENCH_R ', months['FRENCH_R']),
  inCalendar('HEBREW ', months['HEBREW']),
  '_[A-Z]+ [A-Z0-9 ]+',
].join('|')})`;
const datePattern = new RegExp(
  `^(?:(?:(?:ABT|CAL|EST|BEF|AFT|FROM|TO) )?${day}|FROM ${day} TO ${day}|BET ${day} AND ${day})$`,
);
const periodPattern = new RegExp(`^(?:(?:FROM|TO) ${day}|FROM ${day} TO ${day})$`);
const exactPattern = new RegExp(`^\\d{1,2} (?:${months['GREGORIAN'].join('|')}) \\d{3,4}$`);

export const isExactDate = (value: string): boolean => exactPattern.test(value);
export const isPeriod = (value: string): boolean => periodPattern.test(value);

const isBackwards = (from: string, to: string): boolean =>
  (parseDate(from)?.sortValue ?? 0) > (parseDate(to)?.sortValue ?? 0);

const orderRange = (value: string): string =>
  value.replace(/^BET (.+) AND (.+)$/, (range, from: string, to: string) =>
    isBackwards(from, to) ? `BET ${to} AND ${from}` : range,
  );

// "1648/9" is a year that began in March in one calendar and in January in the other.
const chooseYear = (value: string): string =>
  value.replace(/\b(\d{3,4})\/(\d{1,4})\b/g, (both, first: string, second: string) => {
    const year = String(Number(first) + 1);
    return year.endsWith(second) ? year : both;
  });

// Older files often leave out the name of the calendar, but its months give it away.
const nameCalendars = (value: string): string =>
  ['FRENCH_R', 'HEBREW'].reduce(
    (text, calendar) =>
      text.replace(
        new RegExp(`(?:${calendar} )?((?:\\d+ )?(?:${months[calendar].join('|')}) \\d+)`, 'g'),
        `${calendar} $1`,
      ),
    value,
  );

const tidyDate = (written: string): string =>
  orderRange(
    chooseYear(
      nameCalendars(
        written
          .replace(/@#D(ROMAN|UNKNOWN)@ ?/g, '_$1 ')
          .replace(/\s+/g, ' ')
          .trim()
          .toUpperCase()
          .replace(/^INT /, ''),
      ),
    ),
  );

export const upgradeDate = (date: GedcomRecord): Told => {
  const written = date.value.trim();
  const { value, children } = writeModernDate(createRecord('DATE', written));
  const phrase = children[0]?.value;
  const tidy = tidyDate(value);
  if (!tidy || datePattern.test(tidy)) {
    return { value: tidy, phrase: phrase ?? (written.includes('/') ? written : undefined) };
  }
  const understood = interpretDate(value);
  const read = writeModernDate(createRecord('DATE', understood.value)).value;
  return { value: datePattern.test(read) ? read : '', phrase: phrase ?? written };
};

export const upgradeAge = (written: string): Told => {
  const value = written.trim();
  const stage = ageWords[value.toUpperCase()];
  if (stage) return { value: stage.age, phrase: stage.word };
  const [, limit = '', amounts = ''] =
    /^([<>]?) ?((?:\d+ ?[ymwd] ?)+|\d+(?:\.\d+)?)$/i.exec(value) ?? [];
  if (!amounts || amounts.includes('.')) return { value: '', phrase: value };
  const age = /[a-z]/i.test(amounts)
    ? (amounts.toLowerCase().match(/\d+ ?[ymwd]/g) ?? [])
        .map((part) => part.replace(' ', ''))
        .join(' ')
    : `${amounts}y`;
  return { value: [limit, age].filter(Boolean).join(' ') };
};

const decode = (file: string): string => {
  try {
    return decodeURIComponent(file);
  } catch {
    return file;
  }
};

export const upgradePath = (file: string): string => {
  const path = decode(file.trim());
  const encoded = encodeURI(path.replaceAll('\\', '/')).replace(/%5B|%5D/g, (sign) =>
    sign === '%5B' ? '[' : ']',
  );
  if (isOnline(file)) return encodeURI(path);
  const local = encoded.replace(/[?#]/g, encodeURIComponent);
  if (/^file:/i.test(local)) return local;
  if (/^[a-z]:\//i.test(local)) return `file:///${local}`;
  if (local.startsWith('//')) return `file:${local}`;
  return local.startsWith('/') ? `file://${local}` : local.replace(/^(?:\.\/)+/, '');
};

export const upgradeFormat = (file: string, format: string): string =>
  typeOf(file, format) || 'application/octet-stream';

const readLanguages = (): ReadonlyMap<string, string> => {
  const names = new Intl.DisplayNames(['en'], { type: 'language' });
  return new Map(languageCodes.map((code) => [names.of(code)?.toLowerCase() ?? code, code]));
};

export const upgradeLanguage = (written: string): string | undefined => {
  const name = written.trim().toLowerCase();
  if (/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(written.trim())) return written.trim();
  return readLanguages().get(name);
};

// Some programs write degrees, minutes and seconds, such as 50° 3' 1.49".
export const upgradeDegrees = (
  written: string,
  [positive, negative]: string,
): string | undefined => {
  const [, sign = '', degrees, minutes = '0', seconds = '0'] =
    /^([-+NSEW]?) ?(\d+(?:\.\d+)?)(?:° ?(?:(\d+(?:\.\d+)?)['′] ?)?(?:(\d+(?:\.\d+)?)["″])?)?$/i.exec(
      written.trim(),
    ) ?? [];
  if (!degrees) return undefined;
  const side = [negative, '-'].includes(sign.toUpperCase()) ? negative : positive;
  if (minutes === '0' && seconds === '0') return `${side}${degrees}`;
  const position = Number(degrees) + Number(minutes) / 60 + Number(seconds) / 3600;
  return `${side}${position.toFixed(6).replace(/\.?0+$/, '')}`;
};
