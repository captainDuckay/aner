import { GedcomRecord } from '../gedcom/models';
import { linkStatuses, nameTypes, pedigrees, roles } from './constants';

export const phraseTag = 'PHRASE';

const phraseOf = ({ children }: GedcomRecord): string =>
  children.find(({ tag }) => tag === phraseTag)?.value.trim() ?? '';

const withPhrase = (record: GedcomRecord, value: string, phrase: string): GedcomRecord => ({
  ...record,
  value,
  children: [{ tag: phraseTag, id: undefined, value: phrase, children: [] }, ...record.children],
});

const withoutPhrase = (record: GedcomRecord, value: string): GedcomRecord => ({
  ...record,
  value,
  children: record.children.filter(({ tag }) => tag !== phraseTag),
});

// Version 7 has a fixed list, and room for the words themselves when none of it fits.
export const writeCode = (
  record: GedcomRecord,
  codes: Readonly<Record<string, string>>,
): GedcomRecord => {
  const value = record.value.trim();
  if (!value || value.startsWith('_') || phraseOf(record)) return record;
  const word = Object.keys(codes).find((key) => key.toLowerCase() === value.toLowerCase());
  const code = word
    ? codes[word]
    : Object.values(codes).find((known) => known === value.toUpperCase());
  if (!code) return withPhrase(record, 'OTHER', value);
  return code === record.value ? record : { ...record, value: code };
};

const writeWord = (record: GedcomRecord, codes: Readonly<Record<string, string>>): GedcomRecord => {
  const phrase = phraseOf(record);
  if (phrase) return withoutPhrase(record, phrase);
  const word = Object.keys(codes).find((key) => codes[key] === record.value);
  return word ? { ...record, value: word } : record;
};

export const writeModernDate = (record: GedcomRecord): GedcomRecord => {
  const value = record.value
    .replace(
      /@#D(GREGORIAN|JULIAN|FRENCH R|HEBREW)@ ?/g,
      (_, calendar: string) => `${calendar.replace(' ', '_')} `,
    )
    .replace(/(\d) ?B\.C\./g, '$1 BCE');
  const [, date = '', phrase] = /^(?:INT (.+?) )?\((.*)\)$/s.exec(value) ?? [];
  if (phrase && !phraseOf(record)) return withPhrase(record, date, phrase);
  return value === record.value ? record : { ...record, value };
};

const singleDatePattern = /^(?:@#D[A-Z ]+@ )?[A-Z0-9 ]*\d(?: B\.C\.)?$/;
const rangePattern = /\b(?:BET|FROM|TO|BEF|AFT|ABT|CAL|EST)\b/;

const writeOlderDate = (record: GedcomRecord): GedcomRecord => {
  const value = record.value
    .replace(
      /(^| )(GREGORIAN|JULIAN|FRENCH_R|HEBREW) (?=[A-Z0-9])/g,
      (_, space: string, calendar: string) => `${space}@#D${calendar.replace('_', ' ')}@ `,
    )
    .replace(/(\d) BCE\b/g, '$1 B.C.');
  const phrase = phraseOf(record);
  if (phrase && !value) return withoutPhrase(record, `(${phrase})`);
  if (phrase && singleDatePattern.test(value) && !rangePattern.test(value)) {
    return withoutPhrase(record, `INT ${value} (${phrase})`);
  }
  return value === record.value ? record : { ...record, value };
};

// Here the versions differ only in capitals, and version 7 has no code for anything else.
const writeStatus = (record: GedcomRecord, isModern: boolean): GedcomRecord => {
  const word = record.value.trim().toLowerCase();
  if (!linkStatuses.includes(word)) return record;
  const value = isModern ? word.toUpperCase() : word;
  return value === record.value ? record : { ...record, value };
};

export const speakVersion = (
  record: GedcomRecord,
  parentTag: string | undefined,
  isModern: boolean,
): GedcomRecord => {
  if (record.tag === 'DATE') return isModern ? writeModernDate(record) : writeOlderDate(record);
  const write = isModern ? writeCode : writeWord;
  switch (`${parentTag} ${record.tag}`) {
    case 'NAME TYPE':
      return write(record, nameTypes);
    case 'FAMC PEDI':
      return write(record, pedigrees);
    case 'FAMC STAT':
      return writeStatus(record, isModern);
    case 'ASSO RELA':
      return isModern ? { ...writeCode(record, roles), tag: 'ROLE' } : record;
    case 'ASSO ROLE':
      return isModern ? record : { ...writeWord(record, roles), tag: 'RELA' };
    default:
      return record;
  }
};
