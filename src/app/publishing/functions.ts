import { changeDateTags } from '../change-dates/constants';
import { isDay, withoutChangeDates } from '../change-dates/functions';
import { isConfidential, peopleWithIds } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import {
  childWithTag,
  childrenWithTag,
  createRecord,
  referencedId,
  toPlainText,
} from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { listFiles } from '../photos/functions';
import { isSearch } from '../searches/functions';
import {
  changeRecord,
  createHead,
  createSubmitter,
  readStartPersonId,
  setStartPerson,
  withChildren,
} from '../tree-editing/functions';
import {
  confidentialNotice,
  familyLinkTags,
  memberTags,
  namePieceTags,
  neverPublishedTags,
  noteTags,
  releasedTag,
} from './constants';
import { MentionFinder, createMentionFinders } from './mentions';
import { PublicTree, PublishingChoices, WithheldText } from './models';
import { findPrivatePeople } from './privacy';

// The month of JAN is not someone called Jan, but a date can also be told in words.
const isPlainDate = ({ tag, value }: GedcomRecord): boolean =>
  tag === 'DATE' && !value.includes('(');

export const isReleased = (record: GedcomRecord): boolean =>
  childWithTag(record, releasedTag) !== undefined;

export const setReleased = (
  records: GedcomRecords,
  personId: string,
  isPublic: boolean,
): GedcomRecords =>
  changeRecord(records, personId, (record) =>
    withChildren(record, [
      ...record.children.filter(({ tag }) => tag !== releasedTag),
      ...(isPublic ? [createRecord(releasedTag, 'Y')] : []),
    ]),
  );

const isPointer = (value: string): boolean => /^@[^@#\s][^@]*@$/.test(value.trim());

const pointsInto = (ids: { has(id: string): boolean }, { value }: GedcomRecord): boolean =>
  isPointer(value) && ids.has(referencedId(value));

const partnersIn = (family: GedcomRecord): readonly string[] =>
  ['HUSB', 'WIFE'].flatMap((tag) =>
    childrenWithTag(family, tag).map(({ value }) => referencedId(value)),
  );

const linksOnly = (record: GedcomRecord, tags: readonly string[]): GedcomRecords =>
  record.children.filter(({ tag }) => tags.includes(tag)).map((link) => withChildren(link, []));

// Someone private is only worth a place in the tree when they hold two parts of it together.
const findUnneededPeople = (
  tree: FamilyTree,
  isPrivate: (id: string) => boolean,
  startId: string | undefined,
): ReadonlySet<string> => {
  const familiesOf = new Map<string, Set<string>>();
  const membersOf = new Map<string, Set<string>>();
  for (const { id, fatherId, motherId, childIds } of tree.families.values()) {
    const members = [fatherId, motherId, ...childIds].filter((member) => member !== undefined);
    if (members.length < 2) continue;
    membersOf.set(id, new Set(members));
    for (const member of members) {
      familiesOf.set(member, (familiesOf.get(member) ?? new Set()).add(id));
    }
  }

  const unneeded = new Set<string>();
  const waiting = [...tree.people.keys()].filter(isPrivate);
  for (const id of waiting) {
    const families = familiesOf.get(id) ?? new Set();
    if (unneeded.has(id) || id === startId || families.size > 1) continue;
    unneeded.add(id);
    for (const familyId of families) {
      const members = membersOf.get(familyId);
      members?.delete(id);
      const [last, ...others] = members ?? [];
      if (last === undefined || others.length > 0) continue;
      familiesOf.get(last)?.delete(familyId);
      if (isPrivate(last)) waiting.push(last);
    }
  }
  return unneeded;
};

const collectPrivateFiles = (
  records: GedcomRecords,
  isPrivateRecord: (record: GedcomRecord) => boolean,
): ReadonlySet<string> => {
  const recordOf = new Map(records.map((record) => [record.id, record]));
  const files = new Set<string>();
  const seen = new Set<GedcomRecord>();
  const visit = (record: GedcomRecord): void => {
    if (seen.has(record)) return;
    seen.add(record);
    if (record.tag === 'FILE') files.add(record.value.trim());
    const target = isPointer(record.value) && recordOf.get(referencedId(record.value));
    if (target && !['INDI', 'FAM'].includes(target.tag)) visit(target);
    record.children.forEach(visit);
  };
  records.filter(isPrivateRecord).forEach(visit);
  return files;
};

const losesMeaningWithout: Readonly<Record<string, string>> = {
  OBJE: 'TITL',
  FILE: 'TITL',
  SOUR: 'TITL',
};

const removeDangling = (record: GedcomRecord, ids: ReadonlySet<string>): GedcomRecord => {
  let isChanged = false;
  const children = record.children.flatMap((child) => {
    if (isPointer(child.value) && !pointsInto(ids, child)) {
      isChanged = true;
      return [];
    }
    const kept = removeDangling(child, ids);
    isChanged ||= kept !== child;
    return [kept];
  });
  return isChanged ? withChildren(record, children) : record;
};

const saysNothing = ({ value, children }: GedcomRecord): boolean =>
  ['', 'Y'].includes(value.trim()) &&
  children.every((child) => changeDateTags.includes(child.tag) || saysNothing(child));

// The day on an empty fact would tell that something about it is withheld.
const hideEmptyNews = (record: GedcomRecord): GedcomRecord =>
  withChildren(
    record,
    record.children.map((child) =>
      saysNothing(child) ? withoutChangeDates(child) : hideEmptyNews(child),
    ),
  );

export const hasCopies = (records: GedcomRecords): boolean =>
  records.some(
    ({ tag, children }) =>
      (tag === 'SOUR' && children.some((child) => child.tag === 'OBJE')) || hasCopies(children),
  );

const alwaysKeptTags = ['INDI', 'FAM', 'TRLR'];

const collectPointers = (record: GedcomRecord): readonly string[] => [
  referencedId(record.value),
  ...record.children.flatMap(collectPointers),
];

// Shared notes and sources can describe the people who were just hidden.
const removeUnused = (records: GedcomRecords): GedcomRecords => {
  const byId = new Map(records.map((record) => [record.id, record]));
  const used = new Set(records.filter(({ tag }) => alwaysKeptTags.includes(tag)));
  for (const record of used) {
    for (const id of collectPointers(record)) {
      const target = id ? byId.get(id) : undefined;
      if (target) used.add(target);
    }
  }
  return records.filter((record) => used.has(record));
};

const createPublicHead = (records: GedcomRecords, now: Date): GedcomRecords => {
  const version = childWithTag(
    records.find(({ tag }) => tag === 'HEAD'),
    'GEDC',
  );
  return [createHead(now, version), createSubmitter()];
};

export const prepareForPublic = (
  records: GedcomRecords,
  tree: FamilyTree,
  {
    now,
    startId,
    includesNotes,
    includesAdditions,
    includesCopies,
    keepsEveryone = false,
    photoFiles,
  }: PublishingChoices,
): PublicTree => {
  const reasons = findPrivatePeople(records, tree, now);
  const isPrivate = (id: string): boolean => reasons.has(id);
  const unneeded: ReadonlySet<string> = keepsEveryone
    ? new Set()
    : findUnneededPeople(tree, isPrivate, startId);
  const isPrivateFamily = (record: GedcomRecord): boolean =>
    record.tag === 'FAM' && (isConfidential(record) || partnersIn(record).some(isPrivate));
  const privateFiles = collectPrivateFiles(
    records,
    (record) => isPrivate(record.id ?? '') || isPrivateFamily(record),
  );
  const canShowFile = (file: string): boolean => photoFiles.has(file) && !privateFiles.has(file);
  const findersFor = createMentionFinders(tree, isPrivate);
  const withheldTexts: WithheldText[] = [];

  const clean = (
    record: GedcomRecord,
    mentions: MentionFinder,
    person: Person | undefined,
  ): GedcomRecord | undefined => {
    const { tag, value } = record;
    if (changeDateTags.includes(tag)) {
      return includesAdditions && isDay(value) ? withChildren(record, []) : undefined;
    }
    const isLeftOut =
      neverPublishedTags.includes(tag) ||
      isConfidential(record) ||
      pointsInto(reasons, record) ||
      isSearch(record) ||
      (!includesNotes && noteTags.includes(tag)) ||
      (tag === 'FILE' && !canShowFile(value.trim()));
    if (isLeftOut) return undefined;
    const isOwnName = person !== undefined && namePieceTags.includes(tag);
    if (!isOwnName && !isPlainDate(record) && !isPointer(value) && mentions(value)) {
      withheldTexts.push({ person, text: toPlainText(value) });
      return undefined;
    }
    const children = record.children.flatMap((child) =>
      tag === 'SOUR' && child.tag === 'OBJE' && !includesCopies
        ? []
        : (clean(child, mentions, person) ?? []),
    );
    const kept = withChildren(record, children);
    const title = losesMeaningWithout[tag];
    const hasLostTitle = childWithTag(record, title) && !childWithTag(kept, title);
    const hasLostFiles =
      tag === 'OBJE' && childWithTag(record, 'FILE') && !childWithTag(kept, 'FILE');
    return hasLostTitle || hasLostFiles ? undefined : kept;
  };

  // Only the bare links of someone private are kept, which would make disproved parents certain.
  const isHiddenDisproved = (family: GedcomRecord, link: GedcomRecord): boolean => {
    const childId = referencedId(link.value);
    const { disprovedChildIds = [] } = tree.families.get(family.id ?? '') ?? {};
    return link.tag === 'CHIL' && isPrivate(childId) && disprovedChildIds.includes(childId);
  };

  const cleanFamily = (record: GedcomRecord): GedcomRecord | undefined => {
    if (isPrivateFamily(record)) {
      const members = linksOnly(record, memberTags).filter(
        (link) => !pointsInto(unneeded, link) && !isHiddenDisproved(record, link),
      );
      return members.length > 1 ? withChildren(record, members) : undefined;
    }
    const parents = peopleWithIds(tree, partnersIn(record));
    const mentions = findersFor(parents);
    return withChildren(
      record,
      record.children.flatMap((child) => {
        if (isHiddenDisproved(record, child)) return [];
        return memberTags.includes(child.tag) && pointsInto(reasons, child)
          ? withChildren(child, [])
          : (clean(child, mentions, parents[0]) ?? []);
      }),
    );
  };

  const leadsToPrivate = ({ tag, value }: GedcomRecord): boolean => {
    const family = familyLinkTags.includes(tag) && tree.families.get(referencedId(value));
    return (
      !!family &&
      [family.fatherId, family.motherId, ...family.childIds, ...family.disprovedChildIds].some(
        (id = '') => isPrivate(id),
      )
    );
  };

  const cleanPerson = (record: GedcomRecord): GedcomRecord => {
    const person = tree.people.get(record.id ?? '');
    if (!person || isPrivate(person.id)) {
      return withChildren(record, [
        createRecord('RESN', confidentialNotice),
        ...linksOnly(record, familyLinkTags).filter(
          ({ tag, value }) =>
            tag !== 'FAMC' || !person?.disprovedFamilyIds.includes(referencedId(value)),
        ),
      ]);
    }
    const mentions = findersFor([person]);
    return withChildren(
      record,
      record.children.flatMap((child) => {
        const shown = leadsToPrivate(child) ? withoutChangeDates(child) : child;
        return clean(shown, mentions, person) ?? [];
      }),
    );
  };

  const mentionsAnyone = findersFor([]);
  const cleaned = records.flatMap((record) => {
    if (['HEAD', 'SUBM', 'SUBN'].includes(record.tag)) return [];
    if (record.tag === 'TRLR') return [record];
    if (record.tag === 'FAM') return cleanFamily(record) ?? [];
    if (record.tag !== 'INDI') return clean(record, mentionsAnyone, undefined) ?? [];
    return unneeded.has(record.id ?? '') ? [] : [cleanPerson(record)];
  });

  const ids = new Set(cleaned.flatMap(({ id }) => id ?? []));
  const linked = cleaned.map((record) => hideEmptyNews(removeDangling(record, ids)));
  const publicRecords = [...createPublicHead(records, now), ...removeUnused(linked)];

  return {
    records: startId && ids.has(startId) ? setStartPerson(publicRecords, startId) : publicRecords,
    publicCount: tree.people.size - reasons.size,
    privatePeople: [...reasons].flatMap(([id, reason]) =>
      peopleWithIds(tree, [id]).map((person) => ({ person, reason, isLeftOut: unneeded.has(id) })),
    ),
    withheldTexts,
    photoFiles: [...new Set(listFiles(publicRecords))],
  };
};

// For a copy or a book that stays in the family, so everyone keeps their place in it.
export const leaveOutPrivate = (records: GedcomRecords, tree: FamilyTree, now: Date): PublicTree =>
  prepareForPublic(records, tree, {
    now,
    startId: readStartPersonId(records),
    includesNotes: true,
    includesAdditions: true,
    includesCopies: true,
    keepsEveryone: true,
    photoFiles: new Set(listFiles(records)),
  });
