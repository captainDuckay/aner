import { countryOfPerson } from '../archives/functions';
import {
  partnershipsOf,
  parentKindsOf,
  parentLinkOf,
  parentsIn,
  parentsOf,
  siblingsOf,
  describeOtherName,
} from '../family-tree/functions';
import { LifeEvent, Person } from '../family-tree/models';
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
import { findNextSteps, measureProgress, readDismissedSteps } from '../next-steps/functions';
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
  peoplePerAnswer,
  peoplePerSource,
  sourcesPerAnswer,
  stepsPerAnswer,
} from './constants';
import { EventAddress, OpenTree } from './models';

const shorten = (text: string): string =>
  text.length > longestText ? `${text.slice(0, longestText)}…` : text;

const isEmpty = (value: unknown): boolean =>
  value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

const withoutEmpty = <Facts extends object>(facts: Facts): Partial<Facts> =>
  Object.fromEntries(
    Object.entries(facts).filter(([, value]) => !isEmpty(value)),
  ) as Partial<Facts>;

const takePage = <Item>(items: readonly Item[], offset: number, size: number) => ({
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

const nameBriefly = ({ id, name, lifespan }: Person) => withoutEmpty({ id, name, lifespan });

const describeBriefly = ({ living, relationOf }: OpenTree, person: Person) =>
  withoutEmpty({
    ...nameBriefly(person),
    birthplace: person.birth?.place,
    relationToStartPerson: relationOf(person),
    isLiving: living.has(person.id),
  });

const markOf = (value: unknown): string =>
  Array.from(JSON.stringify(value) ?? '', (letter) => letter.charCodeAt(0))
    .reduce((hash, code) => (Math.imul(hash, 31) + code) | 0, 7)
    .toString(36);

const eventIdOf = (records: GedcomRecords, { ownerId, index }: EventAddress): string =>
  `${ownerId}/${index}/${markOf(findRecord(records, ownerId)?.children[index])}`;

// The mark follows what the event says, so an agent cannot change an event it has not read.
export const findEvent = ({ records }: OpenTree, person: Person, eventId: string): LifeEvent => {
  const event = person.events.find((candidate) => eventIdOf(records, candidate) === eventId);
  if (event) return event;
  throw new AgentProblem(
    `${person.name} has no event with the id "${eventId}". It may have changed since you read it. Use getPerson to read the events again.`,
  );
};

const typeOf = (tag: string): string | undefined =>
  Object.entries(eventTypes).find(([, candidate]) => candidate === tag)?.[0];

const describeEvent = (open: OpenTree, event: LifeEvent) => {
  const partner = open.tree.people.get(event.partnerId ?? '');
  return withoutEmpty({
    eventId: eventIdOf(open.records, event),
    type: typeOf(event.tag),
    label: event.label,
    date: event.date?.text,
    place: event.place,
    detail: shorten(event.detail),
    partner: partner && nameBriefly(partner),
    notes: event.notes.map(({ text }) => shorten(text)),
    sources: event.references.map(describeReference),
  });
};

const describeReference = ({
  title,
  page,
  text,
  link,
  isOtherPeoplesTree,
  copies,
}: LifeEvent['references'][number]) =>
  withoutEmpty({
    title,
    page: shorten(page),
    text: shorten(text),
    link,
    isOnlyAnotherTree: isOtherPeoplesTree || undefined,
    hasSavedCopy: copies.length > 0 || undefined,
  });

export const describePerson = (open: OpenTree, person: Person) => {
  const { tree } = open;
  const { father, mother } = parentsOf(tree, person);
  const kinds = parentKindsOf(person);
  const { doubt, note } = parentLinkOf(person);
  const describeParent = (parent: Person | undefined, kind: string) =>
    parent && { ...nameBriefly(parent), ...(kind !== 'birth' && { kind }) };
  return withoutEmpty({
    ...describeBriefly(open, person),
    givenName: person.givenName,
    surname: person.surname,
    otherNames: person.otherNames.map(describeOtherName),
    sex: person.sex,
    father: describeParent(father, kinds.father),
    mother: describeParent(mother, kinds.mother),
    areParentsUncertain: doubt === 'uncertain' || undefined,
    noteAboutParents: shorten(note),
    disprovedParents: person.disprovedFamilyIds.map((id) => {
      const family = tree.families.get(id);
      return withoutEmpty({
        parents: family && parentsIn(tree, family).map(nameBriefly),
        note: shorten(parentLinkOf(person, id).note),
      });
    }),
    siblings: siblingsOf(tree, person).map(nameBriefly),
    families: partnershipsOf(tree, person).map(({ partner, children }) =>
      withoutEmpty({
        partner: partner && nameBriefly(partner),
        children: children.map(nameBriefly),
      }),
    ),
    events: person.events.map((event) => describeEvent(open, event)),
    notes: person.notes.map(({ text }) => shorten(text)),
    sources: person.references.map(describeReference),
    searches: person.searches.map(({ place, result, date }) =>
      withoutEmpty({ place, result: shorten(result), date: date?.text }),
    ),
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

export const listNextSteps = ({ records, tree, start, living }: OpenTree, offset: number) => {
  const steps = start ? findNextSteps(tree, start, readDismissedSteps(records), living) : [];
  const { items, counts } = takePage(steps, offset, stepsPerAnswer);
  return {
    ...counts,
    steps: items.map(({ kind, person, title, reason }) => ({
      kind,
      person: nameBriefly(person),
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
    sources: items.map(({ title, author, publisher, factCount, uses }) =>
      withoutEmpty({
        title,
        author,
        publisher,
        factCount,
        people: uses.slice(0, peoplePerSource).map(({ person }) => nameBriefly(person)),
      }),
    ),
  };
};
