import { monthCodes } from '../dates/constants';
import { parseDate } from '../dates/functions';
import { FamilyTree, Search } from '../family-tree/models';
import { childWithTag, toPlainText, valueOf } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { searchedTag } from './constants';
import { PersonSearch } from './models';

export const isSearch = (record: GedcomRecord): boolean =>
  record.tag === 'NOTE' && childWithTag(record, searchedTag) !== undefined;

const readSearch = (record: GedcomRecord, index: number): Search => {
  const [place = '', ...result] = toPlainText(record.value).split('\n');
  return {
    index,
    place: place.trim(),
    result: result.join('\n').trim(),
    date: parseDate(valueOf(record, searchedTag)),
  };
};

const compareNewestFirst = (first: Search, second: Search): number =>
  (second.date?.sortValue ?? 0) - (first.date?.sortValue ?? 0) || second.index - first.index;

export const readSearches = (record: GedcomRecord): readonly Search[] =>
  record.children
    .flatMap((child, index) => (isSearch(child) ? [readSearch(child, index)] : []))
    .sort(compareNewestFirst);

export const describeDay = (day: Date): string =>
  parseDate(`${day.getDate()} ${monthCodes[day.getMonth()]} ${day.getFullYear()}`)?.text ?? '';

export const findLatestSearches = (tree: FamilyTree, limit: number): readonly PersonSearch[] =>
  [...tree.people.values()]
    .flatMap((person) => person.searches.map((search) => ({ person, search })))
    .sort((first, second) => compareNewestFirst(first.search, second.search))
    .slice(0, limit);
