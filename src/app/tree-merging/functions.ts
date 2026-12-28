import { Difference } from '../comparison/models';
import { childWithTag, pointerTo, referencedId, usesVersion7, valueOf } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { TreePairs } from '../matching/models';
import { dismissedTag } from '../tree-editing/constants';
import { addChild, createIds, replaceChildAt, withChildren } from '../tree-editing/functions';

interface Import {
  readonly added: GedcomRecord[];
  readonly bring: (record: GedcomRecord) => GedcomRecord | undefined;
}

const noteTags = ['NOTE', 'SNOTE'];
const familyLinkTags = ['FAMC', 'FAMS'];
const partnerTags = ['HUSB', 'WIFE'];
const memberTags = [...partnerTags, 'CHIL'];
const idPrefixes: Readonly<Record<string, string>> = {
  INDI: 'I',
  FAM: 'F',
  SOUR: 'S',
  NOTE: 'N',
  SNOTE: 'N',
  OBJE: 'O',
  REPO: 'R',
  SUBM: 'U',
};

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
  const newId = createIds(mine, idPrefixes);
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

const findAt = (
  record: GedcomRecord | undefined,
  [index, ...rest]: readonly number[],
): GedcomRecord | undefined =>
  index === undefined ? record : findAt(record?.children[index], rest);

const changeAt = (
  record: GedcomRecord,
  [index, ...rest]: readonly number[],
  change: (record: GedcomRecord) => GedcomRecord,
): GedcomRecord => {
  if (index === undefined) return change(record);
  const child = record.children[index];
  return child ? replaceChildAt(record, index, changeAt(child, rest, change)) : record;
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

const withoutTags = (record: GedcomRecord, tags: readonly string[]): GedcomRecord =>
  withChildren(
    record,
    record.children.filter(({ tag }) => !tags.includes(tag)),
  );

const freeSlot = (family: GedcomRecord, wanted: string): string | undefined =>
  [wanted, ...partnerTags].find((tag) => !childWithTag(family, tag));

export const takePeople = (
  mine: GedcomRecords,
  theirs: GedcomRecords,
  pairs: TreePairs,
  personIds: readonly string[],
): GedcomRecords => {
  const wanted = new Set(personIds);
  const createId = createIds(mine, idPrefixes);
  const people = new Map([
    ...pairs.people,
    ...personIds.map((id) => [id, createId('INDI')] as const),
  ]);
  const changed = new Map(mine.flatMap((record) => (record.id ? [[record.id, record]] : [])));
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

  const link = (personId: string, familyId: string, tag: string) => {
    const person = changed.get(personId);
    const value = pointerTo(familyId);
    const linkTag = tag === 'CHIL' ? 'FAMC' : 'FAMS';
    if (!person || person.children.some((child) => child.tag === linkTag && child.value === value))
      return;
    changed.set(personId, addChild(person, { tag: linkTag, id: undefined, value, children: [] }));
  };

  for (const family of theirs) {
    if (family.tag !== 'FAM' || !family.id || pairs.disagreeingFamilies.has(family.id)) continue;
    const members = family.children.flatMap((child) => {
      const theirId = referencedId(child.value);
      const id = memberTags.includes(child.tag) ? people.get(theirId) : undefined;
      return id ? [{ tag: child.tag, id, isNew: wanted.has(theirId), child }] : [];
    });
    if (!members.some(({ isNew }) => isNew)) continue;
    const myFamily = changed.get(pairs.families.get(family.id) ?? '');
    if (myFamily?.id) {
      let grown = myFamily;
      for (const { tag, id, isNew, child } of members) {
        const slot = tag === 'CHIL' ? tag : freeSlot(grown, tag);
        if (!isNew || !slot) continue;
        grown = addChild(grown, { ...child, tag: slot, value: pointerTo(id) });
        link(id, myFamily.id, tag);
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
      members.forEach((member) => link(member.id, id, member.tag));
    }
  }

  const created = [...newIds].flatMap((id) => changed.get(id) ?? []);
  return insert(
    mine.map((record) => changed.get(record.id ?? '') ?? record),
    [...created, ...added],
  );
};
