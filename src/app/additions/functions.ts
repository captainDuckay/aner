import {
  addedTag,
  changeDateTags,
  lastChangeTag,
  otherLastChangeTag,
} from '../change-dates/constants';
import { isDay, isFact, isPart } from '../change-dates/functions';
import { parseDate, readDay } from '../dates/functions';
import { GedcomDate } from '../dates/models';
import { eventLabels } from '../family-tree/constants';
import { describeEventKind, peopleWithIds } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { childWithTag, dateOf, referencedId, valueOf } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { currentLocale, joinInWords, translate } from '../language/functions';
import { countFiles } from '../photos/functions';
import { formatDay } from '../tree-editing/functions';
import { Addition, AdditionDay } from './models';

interface DatedFact {
  readonly day: string;
  readonly isAdded: boolean;
  readonly record: GedcomRecord;
}

interface DatedRecord {
  readonly record: GedcomRecord;
  readonly people: readonly Person[];
  readonly newSince: string | undefined;
  readonly facts: readonly DatedFact[];
}

const describeRest: Readonly<Record<string, () => string>> = {
  NAME: () => translate('common.name'),
  ASSO: () => translate('addRelatives.godparentOrWitness'),
  FAMC: () => translate('additions.familyTies'),
  FAMS: () => translate('additions.familyTies'),
};

const readChangeDate = (
  record: GedcomRecord,
): { readonly day: string; readonly isAdded: boolean } | undefined => {
  const mark = record.children.find(
    ({ tag, value }) => changeDateTags.includes(tag) && isDay(value),
  );
  return mark && { day: mark.value, isAdded: mark.tag === addedTag };
};

const withParts = (fact: GedcomRecord): GedcomRecords => [
  fact,
  ...fact.children.filter(isPart).flatMap(withParts),
];

const readFacts = (record: GedcomRecord): readonly DatedFact[] =>
  record.children
    .filter(isFact)
    .flatMap(withParts)
    .flatMap((part) => {
      const change = readChangeDate(part);
      return change ? [{ ...change, record: part }] : [];
    });

const readLastChange = (record: GedcomRecord): string | undefined => {
  const written =
    dateOf(childWithTag(record, lastChangeTag)) || valueOf(record, otherLastChangeTag);
  const day = written.toUpperCase().split(/\s+/).slice(0, 3).join(' ').replace(/^0/, '');
  return isDay(day) ? day : undefined;
};

const positionOf = (day: string): number => parseDate(day)?.sortValue ?? 0;

const readRecord = (record: GedcomRecord, tree: FamilyTree): DatedRecord | undefined => {
  const id = record.id ?? '';
  const family = record.tag === 'FAM' ? tree.families.get(id) : undefined;
  const people = peopleWithIds(tree, family ? [family.fatherId, family.motherId] : [id]);
  if (people.length === 0 || !['INDI', 'FAM'].includes(record.tag)) return undefined;
  const newSince = family ? undefined : readChangeDate(record)?.day;
  const facts = readFacts(record);
  return newSince || facts.length > 0 ? { record, people, newSince, facts } : undefined;
};

const describeFacts = (
  facts: readonly GedcomRecord[],
  findRecord: (id: string) => GedcomRecord | undefined,
): string => {
  const countOf = (...tags: readonly string[]) =>
    facts.filter(({ tag }) => tags.includes(tag)).length;
  const labels = facts.flatMap((fact) => {
    const label =
      fact.tag in eventLabels
        ? describeEventKind(fact.tag, valueOf(fact, 'TYPE'))
        : describeRest[fact.tag]?.();
    return label ? [label.toLowerCase()] : [];
  });
  const [notes, sources] = [countOf('NOTE', 'SNOTE'), countOf('SOUR')];
  const files = facts
    .filter(({ tag }) => tag === 'OBJE')
    .map((link) => {
      const media = findRecord(referencedId(link.value)) ?? link;
      const file = childWithTag(media, 'FILE');
      return { file: file?.value ?? '', format: valueOf(file, 'FORM') || valueOf(media, 'FORM') };
    });
  return joinInWords([
    ...new Set(labels),
    ...(files.length > 0 ? [countFiles(files)] : []),
    ...(notes > 0 ? [translate('counts.notes', { count: notes })] : []),
    ...(sources > 0 ? [translate('counts.sources', { count: sources })] : []),
  ]);
};

const listDated = (records: GedcomRecords, tree: FamilyTree): ReadonlyMap<string, Addition[]> => {
  const dated = records.flatMap((record) => readRecord(record, tree) ?? []);
  const newOn = new Map(
    dated.flatMap(({ record, newSince }) => (newSince ? [[record.id ?? '', newSince]] : [])),
  );
  const media = new Map(
    records.flatMap((record) => (record.tag === 'OBJE' ? [[record.id, record]] : [])),
  );
  const days = new Map<string, Addition[]>();
  for (const { record, people, newSince, facts } of dated) {
    const byDay = Map.groupBy(facts, ({ day }) => day);
    for (const day of new Set([...(newSince ? [newSince] : []), ...byDay.keys()])) {
      const isNewPerson = day === newSince;
      // What is known about someone from the start is not news of its own.
      if (!isNewPerson && people.some(({ id }) => newOn.get(id) === day)) continue;
      const describe = (isAdded: boolean) =>
        isNewPerson
          ? ''
          : describeFacts(
              (byDay.get(day) ?? [])
                .filter((fact) => fact.isAdded === isAdded)
                .map((fact) => fact.record),
              (id) => media.get(id),
            );
      const addition = {
        key: `${record.id}-${day}`,
        people,
        isNewPerson,
        added: describe(true),
        corrected: describe(false),
      };
      days.set(day, [...(days.get(day) ?? []), addition]);
    }
  }
  return days;
};

// Other programs only write when someone was last changed. Aner writes that too, so it says
// nothing new from the first day Aner kept track.
const listUpdated = (
  records: GedcomRecords,
  tree: FamilyTree,
  firstPosition: number,
): ReadonlyMap<string, Addition[]> => {
  const updated = records.flatMap((record) => {
    const person = record.tag === 'INDI' ? tree.people.get(record.id ?? '') : undefined;
    const day = person && readLastChange(record);
    return person && day ? [{ person, day }] : [];
  });
  const days = Map.groupBy(updated, ({ day }) => day);
  return new Map(
    [...days]
      .filter(([day]) => positionOf(day) < firstPosition)
      .map(([day, changes]) => [
        day,
        changes.map(({ person }) => ({
          key: `${person.id}-${day}`,
          people: [person],
          isNewPerson: false,
          added: '',
          corrected: '',
        })),
      ]),
  );
};

export const listAdditions = (records: GedcomRecords, tree: FamilyTree): readonly AdditionDay[] => {
  const dated = listDated(records, tree);
  const first = Math.min(Number.POSITIVE_INFINITY, ...[...dated.keys()].map(positionOf));
  return [...listUpdated(records, tree, first), ...dated]
    .flatMap(([day, additions]) => {
      const date = parseDate(day);
      return date ? [{ key: day, date, additions }] : [];
    })
    .map((day) => ({
      ...day,
      additions: day.additions.toSorted((a, b) => Number(b.isNewPerson) - Number(a.isNewPerson)),
    }))
    .sort((a, b) => b.date.sortValue - a.date.sortValue);
};

export const limitAdditions = (
  days: readonly AdditionDay[],
  limit: number,
): readonly AdditionDay[] => {
  let left = limit;
  return days.flatMap((day) => {
    const additions = day.additions.slice(0, Math.max(left, 0));
    left -= additions.length;
    return additions.length > 0 ? [{ ...day, additions }] : [];
  });
};

export const isSince = ({ sortValue }: GedcomDate, time: number): boolean =>
  sortValue >= positionOf(formatDay(new Date(time)));

export const describeLongDay = (date: GedcomDate): string => {
  const day = readDay(date);
  return day && date.year !== undefined
    ? new Date(date.year, day.month, day.day).toLocaleDateString(currentLocale(), {
        dateStyle: 'long',
      })
    : date.text;
};
