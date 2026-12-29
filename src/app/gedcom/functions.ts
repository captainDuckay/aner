import { decodeGedcom } from '../encoding/functions';
import { speakVersion } from '../gedcom-versions/functions';
import { GedcomRecord } from './models';
import { GedcomRecords } from './types';

interface OpenRecord {
  readonly tag: string;
  readonly id: string | undefined;
  value: string;
  readonly children: OpenRecord[];
}

const longestLine = 240;
const linePattern = /^\s*(\d+) +(?:@([^@]+)@ )?([A-Za-z0-9_]+)(?: (.*))?$/;
const pointerPattern = /^@[^@#\s][^@]*@$/;
const signPattern = /^@#[^@]+@|@#D[A-Z ]+@|@/g;

const isVersion7 = (text: string): boolean => /^\s*1 GEDC\s+2 VERS 7/m.test(text);

// A note can hold lines without a level number. "1845 was a cold year" is one of them.
const isGedcomLine = (level: number, tag: string, depth: number): boolean =>
  level <= depth + 1 && tag === tag.toUpperCase();

export const parseRecords = (text: string): GedcomRecords => {
  const roots: OpenRecord[] = [];
  const openRecords: OpenRecord[] = [];
  let last: OpenRecord | undefined;
  const unescape = isVersion7(text)
    ? (value: string) => value.replace(/^@@/, '@')
    : (value: string) => value.replaceAll('@@', '@');

  for (const line of text.replace(/^\ufeff/, '').split(/\r\n|\n|\r/)) {
    const match = linePattern.exec(line);
    const [, levelText = '', id, tag = '', rawValue = ''] = match ?? [];
    if (!match || !isGedcomLine(Number(levelText), tag, openRecords.length)) {
      last = openRecords.at(-1);
      if (last && line) last.value += `\n${line}`;
      continue;
    }
    const level = Math.min(Number(levelText), openRecords.length);
    const value = unescape(rawValue);
    if (last && tag === 'CONC') {
      const isPairCut = last.value.endsWith('@') && value.startsWith('@');
      last.value += isPairCut ? value.slice(1) : value;
      continue;
    }
    const parent = openRecords[level - 1];
    if (parent && tag === 'CONT') {
      parent.value += `\n${value}`;
      openRecords.length = level;
      last = parent;
      continue;
    }
    const record: OpenRecord = { tag, id, value, children: [] };
    (parent?.children ?? roots).push(record);
    openRecords.length = level;
    openRecords.push(record);
    last = record;
  }
  return roots;
};

export const readGedcom = (data: ArrayBuffer): GedcomRecords => parseRecords(decodeGedcom(data));

const escapeValue = (value: string, isModern: boolean): string => {
  if (pointerPattern.test(value)) return value;
  if (isModern) return value.replace(/^@/, '@@');
  return value.replace(signPattern, (sign) => (sign === '@' ? '@@' : sign));
};

const isSafeCut = (text: string, at: number): boolean =>
  !/[\s@]/.test(text[at - 1]) && !/[\s@\udc00-\udfff]/.test(text[at]);

// Programs disagree on whether spaces around a cut survive, so a line is only cut inside a word.
const cutLongLine = (text: string): readonly string[] => {
  const parts: string[] = [];
  let start = 0;
  while (text.length - start > longestLine) {
    let end = start + longestLine;
    while (end > start + 1 && !isSafeCut(text, end)) end--;
    if (end === start + 1) end = start + longestLine;
    parts.push(text.slice(start, end));
    start = end;
  }
  return [...parts, text.slice(start)];
};

const writtenRecords = new WeakMap<GedcomRecord, string>();

const writeRecord = (
  stored: GedcomRecord,
  level: number,
  isModern: boolean,
  parentTag?: string,
): string => {
  const record = speakVersion(stored, parentTag, isModern);
  const [firstLine, ...otherLines] = record.value.split('\n');
  const cut = (line: string) => {
    const escaped = escapeValue(line, isModern);
    return isModern ? [escaped] : cutLongLine(escaped);
  };
  const writeLine = (lineLevel: number, tag: string, value: string) =>
    value ? `${lineLevel} ${tag} ${value}` : `${lineLevel} ${tag}`;
  const [start, ...rest] = cut(firstLine);
  const tag = record.id ? `@${record.id}@ ${record.tag}` : record.tag;
  return [
    writeLine(level, tag, start),
    ...rest.map((part) => writeLine(level + 1, 'CONC', part)),
    ...otherLines.flatMap((line) =>
      cut(line).map((part, index) => writeLine(level + 1, index === 0 ? 'CONT' : 'CONC', part)),
    ),
    ...record.children.map((child) => writeRecord(child, level + 1, isModern, record.tag)),
  ].join('\n');
};

export const childrenWithTag = (record: GedcomRecord, tag: string): GedcomRecords =>
  record.children.filter((child) => child.tag === tag);

export const childWithTag = (
  record: GedcomRecord | undefined,
  tag: string,
): GedcomRecord | undefined => record?.children.find((child) => child.tag === tag);

export const valueOf = (record: GedcomRecord | undefined, tag: string): string =>
  childWithTag(record, tag)?.value.trim() ?? '';

// Version 7 keeps a date that is told in words apart from the date itself.
export const readDateValue = (date: GedcomRecord | undefined): string => {
  const phrase = valueOf(date, 'PHRASE');
  return date?.value.trim() || (phrase && `(${phrase})`);
};

export const dateOf = (event: GedcomRecord | undefined): string =>
  readDateValue(childWithTag(event, 'DATE'));

export const usesVersion7 = (records: GedcomRecords): boolean =>
  valueOf(
    childWithTag(
      records.find(({ tag }) => tag === 'HEAD'),
      'GEDC',
    ),
    'VERS',
  ).startsWith('7');

export const writeGedcom = (records: GedcomRecords): string => {
  const isModern = usesVersion7(records);
  const lines = records.map((record) => {
    const written = writtenRecords.get(record) ?? writeRecord(record, 0, isModern);
    writtenRecords.set(record, written);
    return written;
  });
  return `${lines.join('\n')}\n`;
};

export const referencedId = (value: string): string => value.replaceAll('@', '').trim();

export const pointerTo = (id: string): string => `@${id}@`;

export const createRecord = (
  tag: string,
  value = '',
  children: GedcomRecords = [],
  id?: string,
): GedcomRecord => ({ tag, id, value, children });

const markupPattern = /<\/?[a-z][^>]*>|<!--.*?-->|&(?:[a-z][a-z0-9]*|#\d+|#x[a-f0-9]+);/is;
const decodedEntities = new Map<string, string>();

const decodeEntity = (entity: string): string => {
  const known = decodedEntities.get(entity);
  if (known !== undefined) return known;
  const { textContent } = new DOMParser().parseFromString(entity, 'text/html').documentElement;
  const decoded = textContent ?? entity;
  decodedEntities.set(entity, decoded);
  return decoded;
};

export const toPlainText = (value: string): string => {
  if (!markupPattern.test(value)) return value.trim();
  return value
    .replace(/<a\s[^>]*?href="([^"]*)"[^>]*>(.*?)<\/a>/gis, (_, href: string, label: string) =>
      label.includes(href) || !href.startsWith('http') ? label : `${label} ${href}`,
    )
    .replace(/<br\s*\/?>|<\/(?:p|div|li|tr)>/gi, '\n')
    .replace(/<!--.*?-->|<\/?[a-z][^>]*>/gis, '')
    .replace(/&(?:[a-z][a-z0-9]*|#\d+|#x[a-f0-9]+);/gi, decodeEntity)
    .replaceAll('\u00a0', ' ')
    .replace(/[ \t]*\n\s*/g, '\n')
    .trim();
};

// Programs leave out what they do not know, so a place can be ", , France".
export const readPlace = (event: GedcomRecord | undefined): string =>
  toPlainText(valueOf(event, 'PLAC'))
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');

const isSameRecord = (first: GedcomRecord, second: GedcomRecord): boolean =>
  first === second ||
  (first.id === second.id &&
    first.tag === second.tag &&
    first.value === second.value &&
    areSameRecords(first.children, second.children));

export const areSameRecords = (first: GedcomRecords, second: GedcomRecords): boolean =>
  first === second ||
  (first.length === second.length &&
    first.every((record, index) => isSameRecord(record, second[index])));
