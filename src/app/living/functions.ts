import { withoutChangeDates } from '../change-dates/functions';
import { longestLikelyLifeYears } from '../family-tree/constants';
import { FamilyTree, Person } from '../family-tree/models';
import { childWithTag, childrenWithTag, createRecord, referencedId } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import {
  createHead,
  createSubmitter,
  readStartPersonId,
  setStartPerson,
} from '../tree-editing/functions';

const youngestLikelyParentYears = 13;
const keptTags = ['SEX', 'FAMS', 'FAMC'];
const memberTags = ['HUSB', 'WIFE', 'CHIL'];

const earliestSignOfLife = (tree: FamilyTree): ReadonlyMap<string, number> => {
  const years = new Map<string, number>();
  const visiting = new Set<string>();

  const visit = (person: Person): number => {
    const known = years.get(person.id);
    if (known !== undefined) return known;
    if (visiting.has(person.id)) return Number.POSITIVE_INFINITY;
    visiting.add(person.id);
    const own = person.events.flatMap(({ date }) => date?.year ?? []);
    const children = person.partnerFamilyIds
      .flatMap((id) => tree.families.get(id)?.childIds ?? [])
      .flatMap((id) => tree.people.get(id) ?? [])
      .map((child) => visit(child) - youngestLikelyParentYears);
    const earliest = Math.min(Number.POSITIVE_INFINITY, ...own, ...children);
    years.set(person.id, earliest);
    return earliest;
  };

  tree.people.forEach(visit);
  return years;
};

export const findLivingIds = (tree: FamilyTree, currentYear: number): ReadonlySet<string> => {
  const signs = earliestSignOfLife(tree);
  return new Set(
    [...tree.people.values()]
      .filter(
        ({ id, death }) =>
          !death &&
          (signs.get(id) ?? Number.POSITIVE_INFINITY) + longestLikelyLifeYears >= currentYear,
      )
      .map(({ id }) => id),
  );
};

const hidePerson = (record: GedcomRecord, person: Person | undefined): GedcomRecord => {
  const name = translate('living.living');
  return {
    ...record,
    children: [
      createRecord('NAME', person?.surname ? `${name} /${person.surname}/` : name),
      ...record.children.filter(({ tag }) => keptTags.includes(tag)).map(withoutChangeDates),
    ],
  };
};

const alwaysKeptTags = ['INDI', 'FAM', 'TRLR'];

const collectReferences = (record: GedcomRecord): readonly string[] => [
  referencedId(record.value),
  ...record.children.flatMap(collectReferences),
];

// Shared notes and sources can describe the people who were just hidden.
export const removeUnused = (records: GedcomRecords): GedcomRecords => {
  const byId = new Map(records.map((record) => [record.id, record]));
  const used = new Set(records.filter(({ tag }) => alwaysKeptTags.includes(tag)));
  for (const record of used) {
    for (const id of collectReferences(record)) {
      const target = id ? byId.get(id) : undefined;
      if (target) used.add(target);
    }
  }
  return records.filter((record) => used.has(record));
};

export const createPublicHead = (records: GedcomRecords, now: Date): GedcomRecords => {
  const version = childWithTag(
    records.find(({ tag }) => tag === 'HEAD'),
    'GEDC',
  );
  return [createHead(now, version), createSubmitter()];
};

const submissionTags = ['HEAD', 'SUBM', 'SUBN'];

export const hideLiving = (records: GedcomRecords, tree: FamilyTree, now: Date): GedcomRecords => {
  const living = findLivingIds(tree, now.getFullYear());
  const hidden = records.map((record) => {
    const id = record.id ?? '';
    if (living.has(id)) return hidePerson(record, tree.people.get(id));
    const family = tree.families.get(id);
    const isPrivate = [family?.fatherId, family?.motherId].some((member) =>
      living.has(member ?? ''),
    );
    return isPrivate
      ? { ...record, children: memberTags.flatMap((tag) => childrenWithTag(record, tag)) }
      : record;
  });
  const publicRecords = removeUnused(hidden.filter(({ tag }) => !submissionTags.includes(tag)));
  const startId = readStartPersonId(records);
  const exported = [...createPublicHead(records, now), ...publicRecords];
  return startId ? setStartPerson(exported, startId) : exported;
};
