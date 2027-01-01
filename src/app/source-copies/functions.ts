import { withoutChangeDates } from '../change-dates/functions';
import { putHighlights } from '../copy-highlights/functions';
import { Highlight } from '../copy-highlights/models';
import { buildFamilyTree, peopleWithIds } from '../family-tree/functions';
import { Reference, Family, FamilyTree, Person, SourceCopy } from '../family-tree/models';
import { referencedId, valueOf } from '../gedcom/functions';
import { GedcomRecord, RecordPlace } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { describeFile, removeUnusedFile } from '../photo-editing/functions';
import { NewPhoto } from '../photo-editing/models';
import { findUrl } from '../rich-text/functions';
import {
  addChild,
  changeAt,
  changeRecord,
  findAt,
  findRecord,
  replaceChildAt,
  withChildren,
} from '../tree-editing/functions';
import { UnkeptReference } from './models';

export const findPageUrl = ({ link, page, text }: Reference): string =>
  link || findUrl(page) || findUrl(text);

// Only an address on the web tells that two references are to the same page. "Birth certificate"
// can be said about anyone.
const keyOf = (reference: Reference): string | undefined => {
  const { sourceId, title, page, text } = reference;
  const url = findPageUrl(reference);
  return url ? JSON.stringify([sourceId ?? title, page, text, url]) : undefined;
};

interface Cited {
  readonly reference: Reference;
  readonly peopleIds: readonly (string | undefined)[];
}

const referencesOf = (
  { id, references, events }: Person | Family,
  peopleIds: Cited['peopleIds'],
): readonly Cited[] =>
  [
    ...references,
    ...events.filter(({ ownerId }) => ownerId === id).flatMap((event) => event.references),
  ].map((reference) => ({ reference, peopleIds }));

const listCited = ({ people, families }: FamilyTree): readonly Cited[] => [
  ...[...people.values()].flatMap((person) => referencesOf(person, [person.id])),
  ...[...families.values()].flatMap((family) =>
    referencesOf(family, [family.fatherId, family.motherId]),
  ),
];

const referencesIn = (tree: FamilyTree): readonly Reference[] =>
  listCited(tree).map(({ reference }) => reference);

export const listCopies = (tree: FamilyTree): readonly SourceCopy[] =>
  referencesIn(tree).flatMap(({ copies }) => copies);

const isAt = ({ ownerId, path }: RecordPlace, other: RecordPlace): boolean =>
  ownerId === other.ownerId && path.join() === other.path.join();

export const findSameReferences = (tree: FamilyTree, place: RecordPlace): readonly Reference[] => {
  const references = referencesIn(tree);
  const wanted = references.find((reference) => isAt(reference, place));
  const key = wanted && keyOf(wanted);
  if (!wanted) return [];
  return key ? references.filter((reference) => keyOf(reference) === key) : [wanted];
};

const changeReferences = (
  records: GedcomRecords,
  places: readonly RecordPlace[],
  change: (reference: GedcomRecord) => GedcomRecord,
): GedcomRecords =>
  places.reduce(
    (current, { ownerId, path }) =>
      changeRecord(current, ownerId, (owner) => changeAt(owner, path, change)),
    records,
  );

const fileIn = (records: GedcomRecords, link: GedcomRecord): string =>
  valueOf(findRecord(records, referencedId(link.value)) ?? link, 'FILE');

const findLink = (records: GedcomRecords, record: GedcomRecord | undefined, file: string): number =>
  record?.children.findIndex((child) => child.tag === 'OBJE' && fileIn(records, child) === file) ??
  -1;

export const addCopies = (
  records: GedcomRecords,
  place: RecordPlace,
  files: readonly NewPhoto[],
): GedcomRecords => {
  const same = findSameReferences(buildFamilyTree(records), place);
  return files.reduce<GedcomRecords>((current, file) => {
    const places = same.filter(({ copies }) => copies.every((copy) => copy.file !== file.file));
    if (places.length === 0) return current;
    const described = describeFile(current, file);
    return changeReferences(described.records, places, (reference) =>
      addChild(reference, described.link),
    );
  }, records);
};

// The highlights belong to the reference and not to the file, because one book can prove many things
// on many pages. A copy that is only with the source itself gets a link of its own to hold them.
export const highlightCopy = (
  records: GedcomRecords,
  place: RecordPlace,
  file: string,
  highlights: readonly Highlight[],
): GedcomRecords =>
  changeReferences(records, findSameReferences(buildFamilyTree(records), place), (reference) => {
    const index = findLink(records, reference, file);
    if (index >= 0) {
      return replaceChildAt(reference, index, putHighlights(reference.children[index], highlights));
    }
    const source = findRecord(records, referencedId(reference.value));
    const link = source?.children[findLink(records, source, file)];
    return link && highlights.length > 0
      ? addChild(reference, putHighlights(withoutChangeDates(link), highlights))
      : reference;
  });

export const removeCopy = (
  records: GedcomRecords,
  place: RecordPlace,
  position: number,
): GedcomRecords => {
  const link = findAt(findRecord(records, place.ownerId), [...place.path, position]);
  if (link?.tag !== 'OBJE') return records;
  const file = fileIn(records, link);
  const removed: GedcomRecord[] = [];
  const places = findSameReferences(buildFamilyTree(records), place);
  const remaining = changeReferences(records, places, (reference) => {
    const index = findLink(records, reference, file);
    removed.push(...reference.children.slice(index, index + 1));
    return replaceChildAt(reference, index, undefined);
  });
  return removed.reduce(removeUnusedFile, remaining);
};

const hasOwnCopy = ({ copies }: Reference): boolean =>
  copies.some(({ position }) => position !== undefined);

// A page that was kept for one person is there for the next one it tells about.
export const takeKnownCopies = (records: GedcomRecords, ownerId: string): GedcomRecords => {
  const references = referencesIn(buildFamilyTree(records));
  const known = new Map(
    references.filter(hasOwnCopy).map((reference) => [keyOf(reference), reference]),
  );
  known.delete(undefined);
  if (known.size === 0) return records;
  return references
    .filter((reference) => reference.ownerId === ownerId && !hasOwnCopy(reference))
    .reduce((current, reference) => {
      const twin = known.get(keyOf(reference));
      const source = twin && findAt(findRecord(current, twin.ownerId), twin.path);
      const links = source?.children.filter(({ tag }) => tag === 'OBJE') ?? [];
      return changeReferences(current, twin ? [reference] : [], (record) =>
        withChildren(record, [...record.children, ...links]),
      );
    }, records);
};

// What is only on the web. Another family tree is no proof, so it is not worth keeping.
export const listUnkept = (tree: FamilyTree): readonly UnkeptReference[] => {
  const found = listCited(tree).filter(({ reference }) => !reference.isOtherPeoplesTree);
  return [...Map.groupBy(found, ({ reference }) => keyOf(reference))].flatMap(([key, uses]) => {
    if (!key || uses.some(({ reference }) => reference.copies.length > 0)) return [];
    const [{ reference }] = uses;
    const people = peopleWithIds(tree, [...new Set(uses.flatMap(({ peopleIds }) => peopleIds))]);
    return [{ key, reference, url: findPageUrl(reference), people }];
  });
};
