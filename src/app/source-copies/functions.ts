import { buildFamilyTree, peopleWithIds } from '../family-tree/functions';
import { Citation, Family, FamilyTree, Person, SourceCopy } from '../family-tree/models';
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
import { Reference } from './models';

export const findPageUrl = ({ link, page, text }: Citation): string =>
  link || findUrl(page) || findUrl(text);

// Only an address on the web tells that two references are to the same page. "Birth certificate"
// can be said about anyone.
const keyOf = (citation: Citation): string | undefined => {
  const { sourceId, title, page, text } = citation;
  const url = findPageUrl(citation);
  return url ? JSON.stringify([sourceId ?? title, page, text, url]) : undefined;
};

interface Cited {
  readonly citation: Citation;
  readonly peopleIds: readonly (string | undefined)[];
}

const citationsOf = (
  { id, citations, events }: Person | Family,
  peopleIds: Cited['peopleIds'],
): readonly Cited[] =>
  [
    ...citations,
    ...events.filter(({ ownerId }) => ownerId === id).flatMap((event) => event.citations),
  ].map((citation) => ({ citation, peopleIds }));

const listCited = ({ people, families }: FamilyTree): readonly Cited[] => [
  ...[...people.values()].flatMap((person) => citationsOf(person, [person.id])),
  ...[...families.values()].flatMap((family) =>
    citationsOf(family, [family.fatherId, family.motherId]),
  ),
];

const citationsIn = (tree: FamilyTree): readonly Citation[] =>
  listCited(tree).map(({ citation }) => citation);

export const listCopies = (tree: FamilyTree): readonly SourceCopy[] =>
  citationsIn(tree).flatMap(({ copies }) => copies);

const isAt = ({ ownerId, path }: RecordPlace, other: RecordPlace): boolean =>
  ownerId === other.ownerId && path.join() === other.path.join();

export const findSameReferences = (tree: FamilyTree, place: RecordPlace): readonly Citation[] => {
  const citations = citationsIn(tree);
  const wanted = citations.find((citation) => isAt(citation, place));
  const key = wanted && keyOf(wanted);
  if (!wanted) return [];
  return key ? citations.filter((citation) => keyOf(citation) === key) : [wanted];
};

const changeCitations = (
  records: GedcomRecords,
  places: readonly RecordPlace[],
  change: (citation: GedcomRecord) => GedcomRecord,
): GedcomRecords =>
  places.reduce(
    (current, { ownerId, path }) =>
      changeRecord(current, ownerId, (owner) => changeAt(owner, path, change)),
    records,
  );

export const addCopies = (
  records: GedcomRecords,
  place: RecordPlace,
  files: readonly NewPhoto[],
): GedcomRecords => {
  const places = findSameReferences(buildFamilyTree(records), place);
  return files.reduce<GedcomRecords>((current, file) => {
    const described = describeFile(current, file);
    return changeCitations(described.records, places, (citation) =>
      addChild(citation, described.link),
    );
  }, records);
};

const fileIn = (records: GedcomRecords, link: GedcomRecord): string =>
  valueOf(findRecord(records, referencedId(link.value)) ?? link, 'FILE');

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
  const remaining = changeCitations(records, places, (citation) => {
    const index = citation.children.findIndex(
      (child) => child.tag === 'OBJE' && fileIn(records, child) === file,
    );
    removed.push(...citation.children.slice(index, index + 1));
    return replaceChildAt(citation, index, undefined);
  });
  return removed.reduce(removeUnusedFile, remaining);
};

const hasOwnCopy = ({ copies }: Citation): boolean =>
  copies.some(({ position }) => position !== undefined);

// A page that was kept for one person is there for the next one it tells about.
export const takeKnownCopies = (records: GedcomRecords, ownerId: string): GedcomRecords => {
  const citations = citationsIn(buildFamilyTree(records));
  const known = new Map(
    citations.filter(hasOwnCopy).map((citation) => [keyOf(citation), citation]),
  );
  known.delete(undefined);
  if (known.size === 0) return records;
  return citations
    .filter((citation) => citation.ownerId === ownerId && !hasOwnCopy(citation))
    .reduce((current, citation) => {
      const twin = known.get(keyOf(citation));
      const source = twin && findAt(findRecord(current, twin.ownerId), twin.path);
      const links = source?.children.filter(({ tag }) => tag === 'OBJE') ?? [];
      return changeCitations(current, twin ? [citation] : [], (record) =>
        withChildren(record, [...record.children, ...links]),
      );
    }, records);
};

// What is only on the web. Another family tree is no proof, so it is not worth keeping.
export const listUnkept = (tree: FamilyTree): readonly Reference[] => {
  const found = listCited(tree).filter(({ citation }) => !citation.isCopiedFromTree);
  return [...Map.groupBy(found, ({ citation }) => keyOf(citation))].flatMap(([key, uses]) => {
    if (!key || uses.some(({ citation }) => citation.copies.length > 0)) return [];
    const [{ citation }] = uses;
    const people = peopleWithIds(tree, [...new Set(uses.flatMap(({ peopleIds }) => peopleIds))]);
    return [{ key, citation, url: findPageUrl(citation), people }];
  });
};
