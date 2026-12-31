import { changeDateTags } from '../change-dates/constants';
import { tellTheSame } from '../change-dates/functions';
import { compareDates, compareWords } from '../comparison/functions';
import { parseDate } from '../dates/functions';
import { partnersOf } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { childrenWithTag, dateOf, pointerTo, readDateValue, valueOf } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { ancestorsOf } from '../kinship/functions';
import { normaliseForSearch } from '../text/functions';
import { dismissedTag } from '../tree-editing/constants';
import { addChild, descendantIds, findRecord, withChildren } from '../tree-editing/functions';
import {
  eventDetailTags,
  linkTags,
  memberTags,
  onceInLifeTags,
  partnerTags,
  singleTags,
} from './constants';

const readName = ({ value }: GedcomRecord): string => value.replaceAll('/', ' ').trim();

const readDetail = ({ value }: GedcomRecord): string => (value === 'Y' ? '' : value.trim());

const isMoreExact = (mine: GedcomRecord, theirs: GedcomRecord): boolean => {
  if (mine.tag === 'SEX') return !['M', 'F'].includes(mine.value);
  if (mine.tag === 'DATE') {
    return (
      compareDates(parseDate(readDateValue(mine)), parseDate(readDateValue(theirs))) === 'moreExact'
    );
  }
  return ['missing', 'moreExact'].includes(compareWords(readName(mine), readName(theirs)));
};

const haveSameTime = (mine: GedcomRecord, theirs: GedcomRecord): boolean => {
  const [myDate, theirDate] = [mine, theirs].map((event) => parseDate(dateOf(event)));
  return onceInLifeTags.includes(mine.tag)
    ? compareDates(myDate, theirDate) !== 'disagrees'
    : myDate?.text === theirDate?.text;
};

const haveSameDetails = (mine: GedcomRecord, theirs: GedcomRecord): boolean =>
  eventDetailTags.every(
    (tag) => compareWords(valueOf(mine, tag), valueOf(theirs, tag)) !== 'disagrees',
  );

const canJoin = (mine: GedcomRecord, theirs: GedcomRecord): boolean => {
  if (mine.tag !== theirs.tag) return false;
  if (singleTags.includes(mine.tag)) return true;
  if (mine.tag === 'NAME') {
    return (
      compareWords(readName(mine), readName(theirs)) !== 'disagrees' &&
      compareWords(valueOf(mine, 'TYPE'), valueOf(theirs, 'TYPE')) !== 'disagrees'
    );
  }
  const isEvent = [mine, theirs].every(
    ({ tag, children }) =>
      onceInLifeTags.includes(tag) || children.some((part) => ['DATE', 'PLAC'].includes(part.tag)),
  );
  return (
    isEvent &&
    readDetail(mine) === readDetail(theirs) &&
    haveSameTime(mine, theirs) &&
    haveSameDetails(mine, theirs)
  );
};

const joinParts = (mine: GedcomRecords, theirs: GedcomRecords): GedcomRecords =>
  theirs.reduce<GedcomRecords>((parts, part) => {
    const isKnown = parts.some((known) => tellTheSame(known, part));
    if (isKnown || changeDateTags.includes(part.tag)) return parts;
    const index = parts.findIndex((known) => canJoin(known, part));
    return index < 0 ? [...parts, part] : parts.with(index, join(parts[index], part));
  }, mine);

const join = (mine: GedcomRecord, theirs: GedcomRecord): GedcomRecord => {
  if (mine.tag === 'DATE') return isMoreExact(mine, theirs) ? theirs : mine;
  const children = joinParts(mine.children, theirs.children);
  const hasValue = singleTags.includes(mine.tag) || mine.tag === 'NAME';
  if (hasValue) return { ...(isMoreExact(mine, theirs) ? theirs : mine), children };
  const saysMore = children.some(({ tag }) => !changeDateTags.includes(tag));
  return { ...mine, value: saysMore ? readDetail(mine) : mine.value, children };
};

const redirect = (record: GedcomRecord, from: string, to: string): GedcomRecord => {
  const children = record.children.map((child) => redirect(child, from, to));
  const isPointer = record.value === pointerTo(from);
  return isPointer || children.some((child, index) => child !== record.children[index])
    ? { ...record, value: isPointer ? pointerTo(to) : record.value, children }
    : record;
};

const isRepeatedLink = (link: GedcomRecord, index: number, all: GedcomRecords): boolean =>
  linkTags.includes(link.tag) &&
  all.findIndex(
    ({ tag, value }) =>
      value === link.value &&
      (tag === link.tag || [tag, link.tag].every((one) => partnerTags.includes(one))),
  ) !== index;

const replaceId = (records: GedcomRecords, from: string, to: string): GedcomRecords =>
  records
    .filter(({ id }) => id !== from)
    .map((record) => {
      const changed = redirect(record, from, to);
      return changed === record
        ? record
        : withChildren(
            changed,
            changed.children.filter((child, index, all) => !isRepeatedLink(child, index, all)),
          );
    });

const partnersIn = (family: GedcomRecord): readonly string[] =>
  partnerTags.flatMap((tag) => childrenWithTag(family, tag).map(({ value }) => value));

const childrenIn = (family: GedcomRecord): readonly string[] =>
  childrenWithTag(family, 'CHIL').map(({ value }) => value);

const areSameFamily = (one: GedcomRecord, other: GedcomRecord, person: string): boolean => {
  const partners = new Set([...partnersIn(one), ...partnersIn(other)]);
  if ([one, other].every((family) => childrenIn(family).includes(person))) {
    return (
      partners.size <= 2 &&
      partnerTags.every((tag) => {
        const [first, second] = [one, other].map((family) => valueOf(family, tag));
        return !first || !second || first === second;
      })
    );
  }
  if (![one, other].every((family) => partnersIn(family).includes(person))) return false;
  if (partners.size > 2) return false;
  return partnersIn(one).length === partnersIn(other).length
    ? partners.size === 2
    : childrenIn(one).some((child) => childrenIn(other).includes(child));
};

const joinFamilies = (mine: GedcomRecord, theirs: GedcomRecord): GedcomRecord => {
  const members = theirs.children.filter(({ tag }) => memberTags.includes(tag));
  const details = theirs.children.filter(({ tag }) => !memberTags.includes(tag));
  const grown = members.reduce((family, member) => {
    const isKnown = family.children.some(
      ({ tag, value }) => memberTags.includes(tag) && value === member.value,
    );
    if (isKnown) return family;
    const slot =
      member.tag === 'CHIL'
        ? member.tag
        : [member.tag, ...partnerTags].find((tag) => !valueOf(family, tag));
    return addChild(family, { ...member, tag: slot ?? member.tag });
  }, mine);
  return withChildren(grown, joinParts(grown.children, details));
};

const mergeFamiliesOf = (records: GedcomRecords, personId: string): GedcomRecords => {
  const person = pointerTo(personId);
  const families = records.filter(
    ({ tag, children }) => tag === 'FAM' && children.some(({ value }) => value === person),
  );
  for (const [index, family] of families.entries()) {
    const twin = families.slice(index + 1).find((other) => areSameFamily(family, other, person));
    if (!twin?.id || !family.id) continue;
    const joined = joinFamilies(family, twin);
    const changed = records.map((record) => (record === family ? joined : record));
    return mergeFamiliesOf(replaceId(changed, twin.id, family.id), personId);
  }
  return records;
};

export const mergePeople = (
  records: GedcomRecords,
  keptId: string,
  otherId: string,
): GedcomRecords => {
  const [kept, other] = [findRecord(records, keptId), findRecord(records, otherId)];
  if (!kept || !other || kept === other) return records;
  const details = other.children.filter(({ tag }) => tag !== dismissedTag);
  const merged = withChildren(kept, joinParts(kept.children, details));
  const changed = records.map((record) => (record === kept ? merged : record));
  return mergeFamiliesOf(replaceId(changed, otherId, keptId), keptId);
};

export const listMergeCandidates = (tree: FamilyTree, person: Person): readonly Person[] => {
  const relatives = new Set([
    ...descendantIds(tree, person),
    ...ancestorsOf(tree, person).map((ancestor) => ancestor.person.id),
    ...partnersOf(tree, person).map(({ id }) => id),
  ]);
  const words = normaliseForSearch(person.name).split(/\s+/);
  const likenessOf = ({ searchText }: Person) =>
    words.filter((word) => searchText.includes(word)).length;
  return [...tree.people.values()]
    .filter(
      ({ id, sex }) =>
        !relatives.has(id) && (sex === person.sex || [sex, person.sex].includes('unknown')),
    )
    .map((candidate) => ({ candidate, likeness: likenessOf(candidate) }))
    .sort((a, b) => b.likeness - a.likeness)
    .map(({ candidate }) => candidate);
};
