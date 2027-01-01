import { countryOfPerson } from '../archives/functions';
import {
  associatedWith,
  describeAssociate,
  describeAssociateBack,
  partnershipsOf,
  kindOfParent,
  parentKindsOf,
  parentLinkOf,
  parentsIn,
  parentsOf,
  siblingsOf,
} from '../family-tree/functions';
import { LifeEvent, Media, Note, Person, Reference, Search } from '../family-tree/models';
import { GedcomRecords } from '../gedcom/types';
import { countWork, tellPlace } from '../place-facts/functions';
import { listPlaceLinks, soughtPlaceOf } from '../place-links/functions';
import {
  ancestorsOf,
  createRelationFinder,
  findRelationPath,
  tellUncertainSteps,
} from '../kinship/functions';
import { currentLanguage } from '../language/functions';
import { describeSpan } from '../life-chapters/functions';
import { Chapter } from '../life-chapters/models';
import { NextStep } from '../next-steps/models';
import { findNextSteps, measureProgress, readDismissedSteps } from '../next-steps/functions';
import { baseNameOf, findPortrait, isOnline, isPicture, isRecording } from '../photos/functions';
import { listUnkept } from '../source-copies/functions';
import { UnkeptReference } from '../source-copies/models';
import { countRepeatedSources } from '../source-editing/functions';
import { filterSources, listSources } from '../sources/functions';
import { normaliseForSearch } from '../text/functions';
import { findRecord } from '../tree-editing/functions';
import { describeYearsOf, linkToArticle } from '../world-events/functions';
import { EventTexts } from '../world-events/types';
import { AgentProblem } from './agent-problem';
import {
  archivesPerStep,
  eventTypes,
  longestText,
  pagesPerAnswer,
  peoplePerAnswer,
  peoplePerSource,
  sourcesPerAnswer,
  stepsPerAnswer,
} from './constants';
import { Entry, EntryAddress, OpenTree } from './models';
import { EntryKind, FoundFile } from './types';

export const shorten = (text: string): string =>
  text.length > longestText ? `${text.slice(0, longestText)}…` : text;

const inFullMark = '/read';
const fileIdStart = 'file/';

interface Reading {
  readonly cut: (text: string) => string;
  readonly mark: string;
}

const briefly: Reading = { cut: shorten, mark: '' };
const inFull: Reading = { cut: (text) => text, mark: inFullMark };

const isEmpty = (value: unknown): boolean =>
  value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

export const withoutEmpty = <Facts extends object>(facts: Facts): Partial<Facts> =>
  Object.fromEntries(
    Object.entries(facts).filter(([, value]) => !isEmpty(value)),
  ) as Partial<Facts>;

export const takePage = <Item>(items: readonly Item[], offset: number, size: number) => ({
  items: items.slice(offset, offset + size),
  counts: withoutEmpty({
    total: items.length,
    nextOffset: offset + size < items.length ? offset + size : undefined,
  }),
});

export const findPerson = ({ tree }: OpenTree, id: string): Person => {
  const person = tree.people.get(id);
  if (person) return person;
  throw new AgentProblem(
    `Nobody in this tree has the id "${id}". Use findPeople to get the ids of people.`,
  );
};

export const nameBriefly = ({ id, name, lifespan }: Person) => withoutEmpty({ id, name, lifespan });

const describeBriefly = ({ living, relationOf }: OpenTree, person: Person) =>
  withoutEmpty({
    ...nameBriefly(person),
    birthplace: person.birth?.place,
    relationToStartPerson: relationOf(person),
    isLiving: living.has(person.id),
  });

export const markOf = (value: unknown): string =>
  Array.from(JSON.stringify(value) ?? '', (letter) => letter.charCodeAt(0))
    .reduce((hash, code) => (Math.imul(hash, 31) + code) | 0, 7)
    .toString(36);

// The mark follows what the entry says, so an agent cannot change an entry it has not read.
const entryIdOf = (
  records: GedcomRecords,
  { ownerId, index }: EntryAddress,
  { mark }: Reading = briefly,
): string => `${ownerId}/${index}/${markOf(findRecord(records, ownerId)?.children[index])}${mark}`;

const listEntries = ({ tree }: OpenTree, person: Person): readonly Entry[] => {
  const listOwn = (
    kind: EntryKind,
    parts: readonly { readonly index: number | undefined }[],
    ownerId = person.id,
  ): readonly Entry[] =>
    parts.flatMap(({ index }) => (index === undefined ? [] : [{ kind, ownerId, index }]));
  return [
    ...person.events.map(({ ownerId, index }): Entry => ({ kind: 'event', ownerId, index })),
    ...listOwn('name', person.otherNames),
    ...listOwn('note', person.notes),
    ...listOwn('search', person.searches),
    ...listOwn('tie', person.associates),
    ...associatedWith(tree, person).flatMap(({ person: owner, associate }) =>
      listOwn('tie', [associate], owner.id),
    ),
  ];
};

export const findEntry = (
  open: OpenTree,
  person: Person,
  entryId: string,
  kind?: EntryKind,
): Entry => {
  const wanted = entryId.endsWith(inFullMark) ? entryId.slice(0, -inFullMark.length) : entryId;
  const entry = listEntries(open, person).find(
    (candidate) =>
      (!kind || candidate.kind === kind) && entryIdOf(open.records, candidate) === wanted,
  );
  if (entry) return entry;
  throw new AgentProblem(
    `${person.name} has no ${kind ?? 'entry'} with the id "${entryId}". It may have changed since you read it. Use getPerson to read the person again.`,
  );
};

export const findEvent = (open: OpenTree, person: Person, eventId: string): LifeEvent => {
  const { ownerId, index } = findEntry(open, person, eventId, 'event');
  return person.events.find((event) => event.ownerId === ownerId && event.index === index)!;
};

export const checkWasReadInFull = (entryId: string, replaced: readonly string[]): void => {
  const isWhole = replaced.every((text) => shorten(text) === text);
  if (isWhole || entryId.endsWith(inFullMark)) return;
  throw new AgentProblem(
    'The text you are replacing is longer than getPerson shows. Read all of it with readInFull, and use the id you get there.',
  );
};

const typeOf = (tag: string): string | undefined =>
  Object.entries(eventTypes).find(([, candidate]) => candidate === tag)?.[0];

const fileIdOf = ({ key, file, title }: Media): string =>
  `${fileIdStart}${key}/${markOf([file, title])}`;

const kindOfFile = (media: Media): string => {
  if (isPicture(media)) return 'photo';
  return isRecording(media) ? 'recording' : 'document';
};

const describeFile = ({ storedFiles }: OpenTree, media: Media, portrait?: Media) => {
  const isHere = storedFiles.has(media.file);
  const isOnWeb = isOnline(media.file);
  return withoutEmpty({
    fileId: fileIdOf(media),
    kind: kindOfFile(media),
    caption: media.title,
    fileName: baseNameOf(media.file),
    isMainPhoto: portrait?.key === media.key || undefined,
    isMissing: (!isHere && !isOnWeb) || undefined,
    address: !isHere && isOnWeb ? media.file : undefined,
  });
};

const listFiles = ({ tree }: OpenTree, person: Person): readonly FoundFile[] => [
  ...person.media.map((media) => ({ media })),
  ...[
    ...person.references,
    ...person.events.flatMap(({ references }) => references),
    ...partnershipsOf(tree, person).flatMap(({ family }) => family.references),
  ].flatMap((reference) => reference.copies.map((media) => ({ media, reference }))),
];

export const isFileId = (entryId: string): boolean => entryId.startsWith(fileIdStart);

export const findFile = (open: OpenTree, person: Person, fileId: string): FoundFile => {
  const found = listFiles(open, person).find(({ media }) => fileIdOf(media) === fileId);
  if (found) return found;
  throw new AgentProblem(
    `${person.name} has no file with the id "${fileId}". It may have changed since you read it. Use getPerson to read the person again.`,
  );
};

export const findPhoto = (open: OpenTree, person: Person, fileId: string): Media => {
  const { media, reference } = findFile(open, person, fileId);
  if (!reference && isPicture(media) && open.storedFiles.has(media.file)) return media;
  throw new AgentProblem(
    'Only photos under "files" that are not missing can be shown in large. Use downloadFile for the others.',
  );
};

export const findReference = (
  open: OpenTree,
  person: Person,
  citation: number,
  eventId?: string,
): Reference => {
  const references = eventId ? findEvent(open, person, eventId).references : person.references;
  const reference = references.find(({ index }) => index === citation);
  if (reference) return reference;
  throw new AgentProblem(
    `There is no source with the citation ${citation} there. Use getPerson to see them, and give the eventId when the source belongs to an event.`,
  );
};

const describeEvent = (open: OpenTree, event: LifeEvent, reading = briefly) => {
  const partner = open.tree.people.get(event.partnerId ?? '');
  return withoutEmpty({
    eventId: entryIdOf(open.records, event, reading),
    type: typeOf(event.tag),
    label: event.label,
    date: event.date?.text,
    place: event.place,
    detail: reading.cut(event.detail),
    partner: partner && nameBriefly(partner),
    notes: event.notes.map(({ text }) => reading.cut(text)),
    sources: event.references.map((reference) => describeReference(open, reference, reading)),
  });
};

const describeReference = (
  open: OpenTree,
  { index, title, page, text, link, isOtherPeoplesTree, copies }: Reference,
  { cut }: Reading = briefly,
) =>
  withoutEmpty({
    citation: index,
    title,
    page: cut(page),
    text: cut(text),
    link,
    isOnlyAnotherTree: isOtherPeoplesTree || undefined,
    copies: copies.map((copy) => describeFile(open, copy)),
  });

const describeNote = (
  { records }: OpenTree,
  ownerId: string,
  { index, text }: Note,
  reading = briefly,
) => ({ noteId: entryIdOf(records, { ownerId, index }, reading), text: reading.cut(text) });

const describeSearch = (
  { records }: OpenTree,
  ownerId: string,
  { index, place, result, date }: Search,
  reading = briefly,
) =>
  withoutEmpty({
    searchId: entryIdOf(records, { ownerId, index }, reading),
    place,
    result: reading.cut(result),
    date: date?.text,
  });

const describeTies = ({ records, tree }: OpenTree, person: Person) =>
  [
    ...person.associates.flatMap((associate) => {
      const other = tree.people.get(associate.personId);
      return other
        ? [{ owner: person, associate, other, role: describeAssociate(other, associate) }]
        : [];
    }),
    ...associatedWith(tree, person).map(({ person: owner, associate }) => ({
      owner,
      associate,
      other: owner,
      role: describeAssociateBack(associate),
    })),
  ].map(({ owner, associate: { index }, other, role }) =>
    withoutEmpty({
      tieId: index === undefined ? undefined : entryIdOf(records, { ownerId: owner.id, index }),
      ...nameBriefly(other),
      role,
    }),
  );

export const readInFull = (open: OpenTree, person: Person, entryId: string) => {
  const entry = findEntry(open, person, entryId);
  const isEntry = ({ index }: { readonly index: number }) => index === entry.index;
  if (entry.kind === 'event') {
    return describeEvent(open, findEvent(open, person, entryId), inFull);
  }
  const note = entry.kind === 'note' && person.notes.find(isEntry);
  if (note) return describeNote(open, person.id, note, inFull);
  const search = entry.kind === 'search' && person.searches.find(isEntry);
  if (search) return describeSearch(open, person.id, search, inFull);
  throw new AgentProblem(
    'getPerson already shows all of that. Only events, notes and searches can be longer.',
  );
};

export const describePerson = (open: OpenTree, person: Person) => {
  const { tree } = open;
  const { father, mother } = parentsOf(tree, person);
  const kinds = parentKindsOf(person);
  const { doubt, note } = parentLinkOf(person);
  const portrait = findPortrait(person, (file) => open.storedFiles.has(file));
  const describeParent = (parent: Person | undefined, kind: string) =>
    parent && { ...nameBriefly(parent), ...(kind !== 'birth' && { kind }) };
  return withoutEmpty({
    ...describeBriefly(open, person),
    givenName: person.givenName,
    surname: person.surname,
    otherNames: person.otherNames.map(({ name, kind, index }) =>
      withoutEmpty({
        nameId:
          index === undefined ? undefined : entryIdOf(open.records, { ownerId: person.id, index }),
        name,
        kind,
      }),
    ),
    sex: person.sex,
    father: describeParent(father, kinds.father),
    mother: describeParent(mother, kinds.mother),
    areParentsUncertain: doubt === 'uncertain' || undefined,
    noteAboutParents: note,
    otherParents: person.parentFamilyIds.slice(1).map((id) => {
      const family = tree.families.get(id);
      const link = parentLinkOf(person, id);
      return withoutEmpty({
        parents:
          family &&
          parentsIn(tree, family).map((parent) =>
            describeParent(parent, kindOfParent(person, family, parent.id)),
          ),
        areUncertain: link.doubt === 'uncertain' || undefined,
        note: link.note,
      });
    }),
    disprovedParents: person.disprovedFamilyIds.map((id) => {
      const family = tree.families.get(id);
      return withoutEmpty({
        parents: family && parentsIn(tree, family).map(nameBriefly),
        note: parentLinkOf(person, id).note,
      });
    }),
    siblings: siblingsOf(tree, person).map(nameBriefly),
    families: partnershipsOf(tree, person).map(({ family, partner, children }) =>
      withoutEmpty({
        partner: partner && nameBriefly(partner),
        children: children.map(nameBriefly),
        notes: family.notes.map(({ text }) => text),
        sources: family.references.map((reference) =>
          withoutEmpty({ ...describeReference(open, reference), citation: undefined }),
        ),
      }),
    ),
    others: describeTies(open, person),
    events: person.events.map((event) => describeEvent(open, event)),
    notes: person.notes.map((note) => describeNote(open, person.id, note)),
    sources: person.references.map((reference) => describeReference(open, reference)),
    files: person.media.map((media) => describeFile(open, media, portrait)),
    searches: person.searches.map((search) => describeSearch(open, person.id, search)),
  });
};

export const describeTree = (open: OpenTree) => {
  const { tree, start, living, records } = open;
  return withoutEmpty({
    people: tree.people.size,
    livingPeople: living.size,
    sources: listSources(records, tree).length,
    language: currentLanguage(),
    startPerson: start && describeBriefly(open, start),
    knownAncestors:
      start &&
      measureProgress(tree, start).map(({ label, known, people, possible }) => ({
        generation: label,
        known,
        possible,
        ...(people < known && { differentPeople: people }),
      })),
  });
};

export const searchPeople = (open: OpenTree, query: string, offset: number) => {
  const words = normaliseForSearch(query).split(/\s+/).filter(Boolean);
  const found = [...open.tree.people.values()].filter(({ searchText }) =>
    words.every((word) => searchText.includes(word)),
  );
  const { items, counts } = takePage(found, offset, peoplePerAnswer);
  return { ...counts, people: items.map((person) => describeBriefly(open, person)) };
};

const descendantsOf = (open: OpenTree, start: Person) => {
  const found = [{ person: start, generation: 0 }];
  const seen = new Set([start.id]);
  for (const { person, generation } of found) {
    for (const child of partnershipsOf(open.tree, person).flatMap(({ children }) => children)) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      found.push({ person: child, generation: generation + 1 });
    }
  }
  return found;
};

export const listLine = (
  open: OpenTree,
  person: Person,
  direction: 'ancestors' | 'descendants',
  generations: number,
  offset: number,
) => {
  const line =
    direction === 'ancestors' ? ancestorsOf(open.tree, person) : descendantsOf(open, person);
  const relationOf = createRelationFinder(open.tree, person);
  const within = line.filter(({ generation }) => generation > 0 && generation <= generations);
  const { items, counts } = takePage(within, offset, peoplePerAnswer);
  return {
    ...counts,
    of: nameBriefly(person),
    direction,
    people: items.map((item) => ({
      ...nameBriefly(item.person),
      generation: item.generation,
      relation: relationOf(item.person),
      isLiving: open.living.has(item.person.id),
    })),
  };
};

export const explainRelation = ({ tree }: OpenTree, person: Person, other: Person) => {
  const path = findRelationPath(tree, person, other);
  const people = { person: nameBriefly(person), otherPerson: nameBriefly(other) };
  if (!path) return { ...people, otherPersonIs: 'not related in this tree' };
  return withoutEmpty({
    ...people,
    otherPersonIs: createRelationFinder(tree, person)(other),
    uncertainties: tellUncertainSteps(path),
    sharedAncestors: path.shared.map(nameBriefly),
    downToFirst: path.toStart.map(nameBriefly),
    downToOther: path.toPerson.map(nameBriefly),
    throughPartner: [path.startPartner, path.partner].flatMap((partner) =>
      partner ? [nameBriefly(partner)] : [],
    ),
  });
};

export const findSteps = ({ records, tree, start, living }: OpenTree): readonly NextStep[] =>
  start ? findNextSteps(tree, start, readDismissedSteps(records), living) : [];

export const listNextSteps = (open: OpenTree, offset: number) => {
  const { items, counts } = takePage(findSteps(open), offset, stepsPerAnswer);
  return {
    ...counts,
    hiddenSteps: readDismissedSteps(open.records).size,
    steps: items.map(({ key, kind, person, otherId, title, reason }) => ({
      stepId: key,
      kind,
      person: nameBriefly(person),
      ...(otherId && { otherPersonId: otherId }),
      question: title,
      reason,
      freeArchives: (countryOfPerson(person)?.archives ?? [])
        .slice(0, archivesPerStep)
        .map(({ name, url }) => ({ name, url })),
    })),
  };
};

const describeChapter = (person: Person, chapter: Chapter, texts: EventTexts) => {
  const { place, span, gap, facts, isReturn, moments, events } = chapter;
  const resident = { name: person.givenName, birthYear: person.birth?.date?.year };
  const sought = isReturn ? undefined : soughtPlaceOf(chapter);
  return withoutEmpty({
    place: place?.name,
    years: span && describeSpan(span),
    whereaboutsUnknown: gap && describeSpan(gap),
    aboutThePlace:
      place && facts && span && !isReturn ? tellPlace(facts, place.name, span, resident) : [],
    livedFromIn1890:
      facts && span && !isReturn
        ? countWork(facts, span).map(({ label, value }) => `${label} ${value}`)
        : [],
    inTheFamily: moments.map(({ event, title, relative }) =>
      withoutEmpty({ date: event.date?.text, what: title, who: relative && nameBriefly(relative) }),
    ),
    inTheWorld: events.map((event) => ({
      years: describeYearsOf(event),
      what: texts[event.id],
      article: linkToArticle(event, currentLanguage()),
    })),
    links:
      sought && listPlaceLinks(sought).map(({ title, source, url }) => ({ title, source, url })),
  });
};

export const tellTimeAndPlace = (
  person: Person,
  chapters: readonly Chapter[],
  texts: EventTexts,
) => ({
  person: nameBriefly(person),
  chapters: chapters.map((chapter) => describeChapter(person, chapter, texts)),
});

export const searchSources = ({ records, tree }: OpenTree, query: string, offset: number) => {
  const { items, counts } = takePage(
    filterSources(listSources(records, tree), query),
    offset,
    sourcesPerAnswer,
  );
  return {
    ...counts,
    repeatedSources: countRepeatedSources(records),
    pagesWithoutCopy: listUnkept(tree).length,
    sources: items.map(({ id, title, author, publisher, factCount, uses }) =>
      withoutEmpty({
        sourceId: id,
        title,
        author,
        publisher,
        factCount,
        people: uses.slice(0, peoplePerSource).map(({ person }) => nameBriefly(person)),
      }),
    ),
  };
};

const pageIdOf = ({ key }: UnkeptReference): string => `page/${markOf(key)}`;

export const listPagesWithoutCopy = ({ tree }: OpenTree, offset: number) => {
  const { items, counts } = takePage(listUnkept(tree), offset, pagesPerAnswer);
  return {
    ...counts,
    pages: items.map((unkept) =>
      withoutEmpty({
        pageId: pageIdOf(unkept),
        address: unkept.url,
        source: unkept.reference.title,
        page: shorten(unkept.reference.page),
        people: unkept.people.slice(0, peoplePerSource).map(nameBriefly),
      }),
    ),
  };
};

export const findPage = ({ tree }: OpenTree, pageId: string): Reference => {
  const unkept = listUnkept(tree).find((page) => pageIdOf(page) === pageId);
  if (unkept) return unkept.reference;
  throw new AgentProblem(
    `There is no page without a copy that has the id "${pageId}". Use listPagesWithoutCopy.`,
  );
};
