import { highlightTag } from '../copy-highlights/constants';
import { eventLabels } from '../family-tree/constants';
import { createRecord, referencedId } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { isSearch } from '../searches/functions';
import { formatDay, withChildren } from '../tree-editing/functions';
import {
  addedTag,
  bookkeepingTags,
  changeDateTags,
  correctedTag,
  datedRecordTags,
  factTags,
  lastChangeTag,
  linkTags,
  partTags,
} from './constants';
import { ChangeKind } from './types';

const tagOf: Readonly<Record<ChangeKind, string>> = { added: addedTag, corrected: correctedTag };

export const isDay = (value: string): boolean => /^\d{1,2} [A-Z]{3} \d{4}$/.test(value);

export const isFact = (record: GedcomRecord): boolean =>
  (record.tag in eventLabels || factTags.includes(record.tag)) && !isSearch(record);

export const isPart = ({ tag }: GedcomRecord): boolean => partTags.includes(tag);

const isLink = ({ tag }: GedcomRecord): boolean => linkTags.includes(tag);

export const withoutChangeDates = (record: GedcomRecord): GedcomRecord => {
  const children = record.children.flatMap((child) =>
    changeDateTags.includes(child.tag) ? [] : [withoutChangeDates(child)],
  );
  return children.length === record.children.length &&
    children.every((child, index) => child === record.children[index])
    ? record
    : withChildren(record, children);
};

const putDate = (record: GedcomRecord, kind: ChangeKind, day: string): GedcomRecord =>
  withChildren(record, [
    ...record.children.filter(({ tag }) => !changeDateTags.includes(tag)),
    createRecord(tagOf[kind], day),
  ]);

const wasAddedOn = ({ children }: GedcomRecord, day: string): boolean =>
  children.some(({ tag, value }) => tag === addedTag && value === day);

const putLastChange = (record: GedcomRecord, day: string): GedcomRecord => {
  const date = createRecord('DATE', day);
  const known = record.children.find(({ tag }) => tag === lastChangeTag);
  if (!known) {
    return withChildren(record, [...record.children, createRecord(lastChangeTag, '', [date])]);
  }
  const others = known.children.filter(({ tag }) => tag !== 'DATE');
  return withChildren(
    record,
    record.children.map((child) =>
      child === known ? withChildren(known, [date, ...others]) : child,
    ),
  );
};

type Comparer = (first: GedcomRecord, second: GedcomRecord) => boolean;

const compareIgnoring =
  (isGone: (id: string) => boolean, ignoredTags = bookkeepingTags): Comparer =>
  (first, second) => {
    const areSame = (one: GedcomRecord, other: GedcomRecord): boolean => {
      if (one === other) return true;
      const isSameValue = one.value === other.value || isGone(referencedId(one.value));
      const [mine, theirs] = [one, other].map(({ children }) =>
        children.filter(({ tag }) => !ignoredTags.has(tag)),
      );
      return (
        one.tag === other.tag &&
        isSameValue &&
        mine.length === theirs.length &&
        mine.every((child, index) => areSame(child, theirs[index]))
      );
    };
    return areSame(first, second);
  };

const hasNoNews: Comparer = compareIgnoring(() => false);

// A highlight is no news, but somebody drew it, so it must not be lost when one of two goes away.
export const tellTheSame: Comparer = compareIgnoring(
  () => false,
  new Set([...bookkeepingTags].filter((tag) => tag !== highlightTag)),
);

const tellTheSameInAnyOrder: Comparer = (first, second) => {
  const [left, others] = [first, second].map(({ children }) =>
    children.filter(({ tag }) => !bookkeepingTags.has(tag)),
  );
  return (
    left.length === others.length &&
    others.every((child) => {
      const index = left.findIndex((other) => hasNoNews(other, child));
      return index >= 0 && left.splice(index, 1).length > 0;
    })
  );
};

const saidIn = ({ value }: GedcomRecord): string => (value === 'Y' ? '' : value);

const isShellOf = ({ tag }: GedcomRecord): boolean =>
  !partTags.includes(tag) && !bookkeepingTags.has(tag);

const compareShells = (
  before: GedcomRecord,
  after: GedcomRecord,
  isSame: Comparer,
): ChangeKind | undefined => {
  const [old, current] = [before, after].map(({ children }) => children.filter(isShellOf));
  const isEverythingKept =
    (!saidIn(before) || saidIn(before) === saidIn(after)) &&
    old.every((part) => current.some((other) => isSame(part, other)));
  if (!isEverythingKept) return 'corrected';
  if (saidIn(before) === saidIn(after) && old.length === current.length) return undefined;
  return isLink(after) || isPart(after) ? 'corrected' : 'added';
};

interface Dating {
  readonly day: string;
  readonly isSame: Comparer;
}

interface ChildDating extends Dating {
  readonly canDate: (child: GedcomRecord) => boolean;
  readonly dateChange: (before: GedcomRecord, after: GedcomRecord) => GedcomRecord;
}

const dateChildren = (
  before: GedcomRecords,
  after: GedcomRecords,
  { day, isSame, canDate, dateChange }: ChildDating,
): GedcomRecords => {
  const [known, kept] = [new Set(before), new Set(after)];
  const open = before.filter((child) => !kept.has(child));
  const takeOpen = (isWanted: (child: GedcomRecord) => boolean): GedcomRecord | undefined => {
    const index = open.findIndex(isWanted);
    return index < 0 ? undefined : open.splice(index, 1)[0];
  };
  const unchanged = new Set(
    after.filter((child) => known.has(child) || takeOpen((other) => isSame(other, child))),
  );
  return after.map((child) => {
    if (unchanged.has(child) || !canDate(child)) return child;
    const previous = takeOpen(({ tag }) => tag === child.tag);
    return previous
      ? dateChange(previous, child)
      : putDate(withoutChangeDates(child), 'added', day);
  });
};

const putChange = (
  before: GedcomRecord,
  after: GedcomRecord,
  kind: ChangeKind,
  day: string,
): GedcomRecord => putDate(after, wasAddedOn(before, day) ? 'added' : kind, day);

const dateFact = (before: GedcomRecord, after: GedcomRecord, dating: Dating): GedcomRecord => {
  const children = dateChildren(before.children, after.children, {
    ...dating,
    canDate: isPart,
    dateChange: (previous, part) => dateFact(previous, part, dating),
  });
  const fact = withChildren(after, children);
  const change = compareShells(before, after, dating.isSame);
  return change ? putChange(before, fact, change, dating.day) : fact;
};

// Puts the day on everything that is new or different, so the file itself remembers it.
export const dateChanges = (
  before: GedcomRecords,
  after: GedcomRecords,
  now: Date,
): GedcomRecords => {
  const day = formatDay(now);
  const [known, kept] = [new Set(before), new Set(after)];
  const changed = new Set(
    after.filter((record) => !known.has(record) && datedRecordTags.includes(record.tag)),
  );
  if (changed.size === 0) return after;

  const stillThere = new Set(after.map(({ id }) => id));
  const replaced = before.filter((record) => !kept.has(record));
  const previous = new Map(replaced.map((record) => [record.id, record]));
  const gone = replaced.filter(({ id }) => id !== undefined && !stillThere.has(id));
  const goneIds = new Set(gone.map(({ id }) => id));
  // Someone is only gone when they were removed, or became one with somebody who is still here.
  const hasFewerPeople = gone.some(({ tag }) => ['INDI', 'FAM'].includes(tag));
  const isSame = compareIgnoring((id) => goneIds.has(id));
  const hasNewPeople = [...changed].some(({ tag, id }) => tag === 'INDI' && !previous.has(id));

  return after.map((record) => {
    if (!changed.has(record)) return record;
    const old = previous.get(record.id);
    if (!old && record.tag === 'INDI') {
      return putLastChange(putDate(withoutChangeDates(record), 'added', day), day);
    }
    if (old && tellTheSameInAnyOrder(old, record)) return record;
    if (record.tag === 'SOUR' || hasFewerPeople) return putLastChange(record, day);
    const children = dateChildren(old?.children ?? [], record.children, {
      day,
      isSame,
      canDate: (child) => isFact(child) && !(hasNewPeople && isLink(child)),
      dateChange: (previous, fact) => dateFact(previous, fact, { day, isSame }),
    });
    return putLastChange(withChildren(record, children), day);
  });
};
