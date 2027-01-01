import { changeDateTags } from '../change-dates/constants';
import { Difference } from '../comparison/models';
import { childWithTag, pointerTo, referencedId, usesVersion7, valueOf } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { TreePairs } from '../matching/models';
import { dismissedTag } from '../tree-editing/constants';
import {
  addChild,
  changeAt,
  createIds,
  findAt,
  replaceChildAt,
  withoutTags,
} from '../tree-editing/functions';

interface Import {
  readonly added: GedcomRecord[];
  readonly bring: (record: GedcomRecord) => GedcomRecord | undefined;
}

interface Member {
  readonly tag: string;
  readonly id: string;
  readonly theirId: string;
  readonly isNew: boolean;
  readonly child: GedcomRecord;
}

const noteTags = ['NOTE', 'SNOTE'];
const familyLinkTags = ['FAMC', 'FAMS'];
const partnerTags = ['HUSB', 'WIFE'];
const memberTags = [...partnerTags, 'CHIL'];
const isPointer = (value: string): boolean => /^@[^@#\s][^@]*@$/.test(value.trim());

const describeContent = ({ tag, value, children }: GedcomRecord): string =>
  JSON.stringify([tag, value, children.map(describeContent)]);

const sourceKey = (record: GedcomRecord): string =>
  ['TITL', 'AUTH', 'PUBL'].map((tag) => valueOf(record, tag).trim().toLowerCase()).join('|');

const contentKey = (record: GedcomRecord): string =>
  record.tag === 'SOUR' && childWithTag(record, 'TITL')
    ? sourceKey(record)
    : describeContent(record);

const startImport = (
  mine: GedcomRecords,
  theirs: GedcomRecords,
  { people, families }: Pick<TreePairs, 'people' | 'families'>,
): Import => {
  const theirRecords = new Map(
    theirs.flatMap((record) => (record.id ? [[record.id, record]] : [])),
  );
  const known = new Map(
    mine.flatMap((record) =>
      record.id && !['INDI', 'FAM'].includes(record.tag) ? [[contentKey(record), record.id]] : [],
    ),
  );
  const noteTag = usesVersion7(mine) ? 'SNOTE' : 'NOTE';
  const newId = createIds(mine);
  const added: GedcomRecord[] = [];
  const shared = new Map<string, string>();

  const bringShared = (record: GedcomRecord, theirId: string): string => {
    const brought = shared.get(theirId);
    if (brought) return brought;
    const tag = noteTags.includes(record.tag) ? noteTag : record.tag;
    const id = newId(tag);
    shared.set(theirId, id);
    const copy = {
      ...record,
      tag,
      id,
      children: record.children.flatMap((child) => bring(child) ?? []),
    };
    const sameId = known.get(contentKey(copy));
    if (sameId) shared.set(theirId, sameId);
    else {
      added.push(copy);
      known.set(contentKey(copy), id);
    }
    return sameId ?? id;
  };

  const bring = (record: GedcomRecord): GedcomRecord | undefined => {
    if (changeDateTags.includes(record.tag)) return undefined;
    const children = record.children.flatMap((child) => bring(child) ?? []);
    if (!isPointer(record.value)) return { ...record, children };
    const theirId = referencedId(record.value);
    const target = theirRecords.get(theirId);
    if (!target) return undefined;
    const id =
      target.tag === 'INDI' || target.tag === 'FAM'
        ? (people.get(theirId) ?? families.get(theirId))
        : bringShared(target, theirId);
    if (!id) return undefined;
    const tag = noteTags.includes(record.tag) ? noteTag : record.tag;
    return { ...record, tag, value: pointerTo(id), children };
  };

  return { added, bring };
};

const insert = (records: GedcomRecords, added: GedcomRecords): GedcomRecords => {
  const end = records.findLastIndex(({ tag }) => tag !== 'TRLR') + 1;
  return [...records.slice(0, end), ...added, ...records.slice(end)];
};

const putPart = (record: GedcomRecord, part: GedcomRecord): GedcomRecord => {
  const index = record.children.findIndex(({ tag }) => tag === part.tag);
  const changed = index < 0 ? addChild(record, part) : replaceChildAt(record, index, part);
  return changed.value === 'Y' ? { ...changed, value: '' } : changed;
};

export const takeDifferences = (
  mine: GedcomRecords,
  theirs: GedcomRecords,
  pairs: TreePairs,
  differences: readonly Difference[],
): GedcomRecords => {
  const theirRecords = new Map(theirs.map((record) => [record.id, record]));
  const changed = new Map(mine.flatMap((record) => (record.id ? [[record.id, record]] : [])));
  const { added, bring } = startImport(mine, theirs, pairs);
  for (const { from, to, part } of differences) {
    const source = from && findAt(theirRecords.get(from.ownerId), from.path);
    const wanted = part ? childWithTag(source, part) : source;
    const brought = wanted && bring(wanted);
    const target = changed.get(to.ownerId);
    if (!brought || !target) continue;
    const change = (record: GedcomRecord) =>
      part ? putPart(record, brought) : addChild(record, brought);
    changed.set(to.ownerId, changeAt(target, to.path, change));
  }
  return insert(
    mine.map((record) => changed.get(record.id ?? '') ?? record),
    added,
  );
};

const freeSlot = (family: GedcomRecord, wanted: string): string | undefined =>
  [wanted, ...partnerTags].find((tag) => !childWithTag(family, tag));

export const takePeople = (
  mine: GedcomRecords,
  theirs: GedcomRecords,
  pairs: TreePairs,
  personIds: readonly string[],
): GedcomRecords => {
  const wanted = new Set(personIds);
  const createId = createIds(mine);
  const people = new Map([
    ...pairs.people,
    ...personIds.map((id) => [id, createId('INDI')] as const),
  ]);
  const changed = new Map(mine.flatMap((record) => (record.id ? [[record.id, record]] : [])));
  const theirRecords = new Map(theirs.map((record) => [record.id, record]));
  const newIds = new Set<string>();
  const { added, bring } = startImport(mine, theirs, { people, families: new Map() });

  for (const record of theirs) {
    const id = people.get(record.id ?? '');
    if (!id || !wanted.has(record.id ?? '')) continue;
    const copy = bring(withoutTags(record, [...familyLinkTags, dismissedTag]));
    if (!copy) continue;
    changed.set(id, { ...copy, id });
    newIds.add(id);
  }

  // The link tells how the child belongs there, and how sure that is.
  const bringLinkDetails = (theirId: string, theirFamilyId: string, linkTag: string) =>
    theirRecords
      .get(theirId)
      ?.children.find(({ tag, value }) => tag === linkTag && referencedId(value) === theirFamilyId)
      ?.children.flatMap((detail) => bring(detail) ?? []) ?? [];

  const link = (
    { id: personId, theirId, tag }: Member,
    familyId: string,
    theirFamilyId: string,
  ) => {
    const person = changed.get(personId);
    const value = pointerTo(familyId);
    const linkTag = tag === 'CHIL' ? 'FAMC' : 'FAMS';
    if (!person || person.children.some((child) => child.tag === linkTag && child.value === value))
      return;
    const children = bringLinkDetails(theirId, theirFamilyId, linkTag);
    changed.set(personId, addChild(person, { tag: linkTag, id: undefined, value, children }));
  };

  for (const family of theirs) {
    if (family.tag !== 'FAM' || !family.id || pairs.disagreeingFamilies.has(family.id)) continue;
    const members = family.children.flatMap((child): readonly Member[] => {
      const theirId = referencedId(child.value);
      const id = memberTags.includes(child.tag) ? people.get(theirId) : undefined;
      return id ? [{ tag: child.tag, id, theirId, isNew: wanted.has(theirId), child }] : [];
    });
    if (!members.some(({ isNew }) => isNew)) continue;
    const myFamily = changed.get(pairs.families.get(family.id) ?? '');
    if (myFamily?.id) {
      let grown = myFamily;
      for (const member of members) {
        const { tag, id, isNew, child } = member;
        const slot = tag === 'CHIL' ? tag : freeSlot(grown, tag);
        if (!isNew || !slot) continue;
        grown = addChild(grown, { ...child, tag: slot, value: pointerTo(id) });
        link(member, myFamily.id, family.id);
      }
      changed.set(myFamily.id, grown);
    } else if (members.length > 1) {
      const id = createId('FAM');
      const copy = bring(withoutTags(family, memberTags));
      if (!copy) continue;
      const children = members.map(({ tag, id: memberId, child }) => ({
        ...child,
        tag,
        value: pointerTo(memberId),
        children: child.children.flatMap((detail) => bring(detail) ?? []),
      }));
      changed.set(id, { ...copy, id, children: [...children, ...copy.children] });
      newIds.add(id);
      const theirFamilyId = family.id;
      members.forEach((member) => link(member, id, theirFamilyId));
    }
  }

  const created = [...newIds].flatMap((id) => changed.get(id) ?? []);
  return insert(
    mine.map((record) => changed.get(record.id ?? '') ?? record),
    [...created, ...added],
  );
};
