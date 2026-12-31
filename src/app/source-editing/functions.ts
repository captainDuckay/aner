import { tellTheSame } from '../change-dates/functions';
import { childWithTag, pointerTo, referencedId, toPlainText, valueOf } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { findUnusedSources } from '../sources/functions';
import { changeRecord, findRecord, setChildValue, withChildren } from '../tree-editing/functions';
import { emptySource } from './constants';
import { SourceDraft } from './models';

const draftTags: Readonly<Record<keyof SourceDraft, string>> = {
  title: 'TITL',
  author: 'AUTH',
  publisher: 'PUBL',
};
const describingTags = ['AUTH', 'PUBL', 'TEXT', 'ABBR', '_TYPE'];
const repeatedTags = ['NOTE', 'SNOTE', 'OBJE', 'REPO', 'REFN', 'UID', '_UID', 'EXID'];

const readPart = (record: GedcomRecord, tag: string): string =>
  toPlainText(valueOf(record, tag)).toLowerCase();

const isSameSource = (first: GedcomRecord, second: GedcomRecord): boolean =>
  readPart(first, 'TITL') !== '' &&
  readPart(first, 'TITL') === readPart(second, 'TITL') &&
  describingTags.every((tag) => {
    const [one, other] = [readPart(first, tag), readPart(second, tag)];
    return !one || !other || one === other;
  });

const isSource = ({ tag, id }: GedcomRecord): boolean => tag === 'SOUR' && id !== undefined;

const pointElsewhere = (
  record: GedcomRecord,
  targets: ReadonlyMap<string, string>,
): GedcomRecord => {
  const children = record.children.map((child) => pointElsewhere(child, targets));
  const target = record.tag === 'SOUR' && targets.get(referencedId(record.value));
  if (!target && children.every((child, index) => child === record.children[index])) return record;
  const unique = children.filter(
    (child, index) =>
      child.tag !== 'SOUR' || children.findIndex((other) => tellTheSame(other, child)) === index,
  );
  return { ...record, value: target ? pointerTo(target) : record.value, children: unique };
};

const takeOver = (kept: GedcomRecord, other: GedcomRecord): GedcomRecord =>
  withChildren(kept, [
    ...kept.children,
    ...other.children.filter((child) =>
      repeatedTags.includes(child.tag)
        ? !kept.children.some((known) => tellTheSame(known, child))
        : !childWithTag(kept, child.tag),
    ),
  ]);

const joinGroups = (records: GedcomRecords, groups: readonly GedcomRecords[]): GedcomRecords => {
  const joined = new Map(groups.map(([kept, ...others]) => [kept, others.reduce(takeOver, kept)]));
  const targets = new Map(
    groups.flatMap(([kept, ...others]) =>
      others.map(({ id = '' }): [string, string] => [id, kept.id ?? '']),
    ),
  );
  return records
    .filter(({ id }) => !targets.has(id ?? ''))
    .map((record) => pointElsewhere(joined.get(record) ?? record, targets));
};

const writeSource = (record: GedcomRecord, draft: SourceDraft): GedcomRecord =>
  (Object.keys(draftTags) as (keyof SourceDraft)[]).reduce((current, part) => {
    const [tag, text] = [draftTags[part], draft[part].trim()];
    return toPlainText(valueOf(current, tag)) === text
      ? current
      : setChildValue(current, tag, text);
  }, record);

export const readSourceDraft = (records: GedcomRecords, id: string): SourceDraft => {
  const record = findRecord(records, id);
  if (!record) return emptySource;
  const [title, author, publisher] = Object.values(draftTags).map((tag) =>
    toPlainText(valueOf(record, tag)),
  );
  return { title, author, publisher };
};

export const findTwins = (
  records: GedcomRecords,
  id: string,
  draft: SourceDraft,
): readonly GedcomRecord[] => {
  const record = findRecord(records, id);
  if (!record) return [];
  const written = writeSource(record, draft);
  return records.filter(
    (other) => isSource(other) && other.id !== id && isSameSource(written, other),
  );
};

export const saveSource = (
  records: GedcomRecords,
  id: string,
  draft: SourceDraft,
): GedcomRecords => {
  const twins = findTwins(records, id, draft);
  const written = changeRecord(records, id, (record) => writeSource(record, draft));
  const kept = findRecord(written, id);
  return kept && twins.length > 0 ? joinGroups(written, [[kept, ...twins]]) : written;
};

const findRepeatedSources = (records: GedcomRecords): readonly GedcomRecords[] => {
  const groups = Map.groupBy(
    records.filter((record) => isSource(record) && readPart(record, 'TITL')),
    (record) => ['TITL', ...describingTags].map((tag) => readPart(record, tag)).join('\n'),
  );
  return [...groups.values()].filter(({ length }) => length > 1);
};

export const countRepeatedSources = (records: GedcomRecords): number =>
  findRepeatedSources(records).reduce((sum, group) => sum + group.length - 1, 0);

export const joinRepeatedSources = (records: GedcomRecords): GedcomRecords =>
  joinGroups(records, findRepeatedSources(records));

export const removeUnusedSources = (records: GedcomRecords, onlyId?: string): GedcomRecords => {
  const unused = new Set(
    findUnusedSources(records)
      .map(({ id }) => id)
      .filter((id) => onlyId === undefined || id === onlyId),
  );
  return records.filter(({ id }) => id === undefined || !unused.has(id));
};
