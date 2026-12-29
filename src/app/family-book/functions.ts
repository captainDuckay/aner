import { parentsOf, partnershipsOf, siblingsOf, sortByBirth } from '../family-tree/functions';
import { Citation, FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { ancestorsOf, describeAncestor, describeGeneration } from '../kinship/functions';
import { Ancestor } from '../kinship/models';
import { currentLocale, translate } from '../language/functions';
import { tellLife } from '../life-story/functions';
import { BookChapter, BookCouple, BookPerson, BookSource, FamilyBook } from './models';

export const numberOf = (path: string): number =>
  path.split('').reduce((number, step) => number * 2 + (step === 'm' ? 1 : 0), 1);

const childNumberOf = (number: number): number => Math.floor(number / 2);

const keyOf = ({ title, page, text }: Citation): string => [title, page, text].join('\n');

const isOriginal = ({ isCopiedFromTree }: Citation): boolean => !isCopiedFromTree;

const listSources = (people: readonly Person[]): readonly BookSource[] => {
  const citations = people
    .flatMap((person) => [
      ...person.citations,
      ...person.events.flatMap((event) => event.citations),
    ])
    .filter(isOriginal);
  const unique = new Map(citations.map((citation) => [keyOf(citation), citation]));
  return [...unique].map(([key, { title, page, text }], index) => ({
    key,
    number: index + 1,
    title,
    page,
    text,
  }));
};

const saysSomething = ({ date, place, detail, notes }: LifeEvent): boolean =>
  Boolean(date || place || detail || notes.length > 0);

const describePerson = (
  tree: FamilyTree,
  { person, path }: Ancestor,
  numbers: ReadonlyMap<string, number>,
  isHidden: boolean,
): BookPerson => {
  const findNumbers = (citations: readonly Citation[]) => [
    ...new Set(citations.flatMap((citation) => numbers.get(keyOf(citation)) ?? [])),
  ];
  return {
    person,
    number: numberOf(path),
    relation: path ? describeAncestor(person.sex, path) : '',
    story: isHidden ? '' : tellLife(tree, person),
    events: person.events
      .filter(saysSomething)
      .map((event) => ({ event, sources: findNumbers(event.citations) })),
    notes: person.notes,
    sources: findNumbers(person.citations),
  };
};

const withoutRepeats = ([first, second]: readonly BookPerson[]): readonly BookPerson[] => {
  if (!second) return [first];
  const told = new Set(first.events.map(({ event }) => event.key));
  return [
    first,
    {
      ...second,
      events: second.events.filter(
        ({ event }) => event.partnerId !== first.person.id || !told.has(event.key),
      ),
    },
  ];
};

const groupIntoCouples = (
  tree: FamilyTree,
  people: readonly BookPerson[],
  findChild: (number: number) => Person | undefined,
): readonly BookCouple[] => {
  const numbers = [...new Set(people.map(({ number }) => childNumberOf(number)))];
  return numbers.map((childNumber) => {
    const parents = people.filter(({ number }) => childNumberOf(number) === childNumber);
    const child = findChild(childNumber);
    return {
      childNumber,
      people: withoutRepeats(parents),
      children: child
        ? sortByBirth([...siblingsOf(tree, child), child])
        : partnershipsOf(tree, parents[0].person).flatMap(({ children }) => children),
    };
  });
};

const listMissing = (tree: FamilyTree, children: readonly Ancestor[]): readonly string[] =>
  children.flatMap(({ person }) => {
    const { father, mother } = parentsOf(tree, person);
    if (father && mother) return [];
    if (father) return [translate('familyBook.motherOf', { person: person.name })];
    if (mother) return [translate('familyBook.fatherOf', { person: person.name })];
    return [translate('familyBook.parentsOf', { person: person.name })];
  });

const sortByName = (people: readonly BookPerson[]): readonly BookPerson[] => {
  const { compare } = new Intl.Collator(currentLocale());
  return [...people].sort(
    ({ person: a }, { person: b }) =>
      compare(a.surname, b.surname) || compare(a.givenName, b.givenName),
  );
};

export const writeBook = (
  tree: FamilyTree,
  start: Person,
  mostGenerations: number,
  hiddenIds: ReadonlySet<string> = new Set(),
): FamilyBook => {
  const ancestors = ancestorsOf(tree, start).filter(
    ({ generation }) => generation <= mostGenerations,
  );
  const sources = listSources(ancestors.map(({ person }) => person));
  const numbers = new Map(sources.map(({ key, number }) => [key, number]));
  const people = ancestors.map((ancestor) =>
    describePerson(tree, ancestor, numbers, hiddenIds.has(ancestor.person.id)),
  );
  const byNumber = new Map(people.map(({ number, person }) => [number, person]));
  const deepest = ancestors.at(-1)?.generation ?? 0;

  const chapters = Array.from({ length: deepest + 1 }, (_, generation): BookChapter => {
    const isHere = (_person: BookPerson, index: number) =>
      ancestors[index].generation === generation;
    return {
      generation,
      title: describeGeneration(generation),
      couples: groupIntoCouples(tree, people.filter(isHere), (number) => byNumber.get(number)),
      missing: listMissing(
        tree,
        ancestors.filter((ancestor) => ancestor.generation === generation - 1),
      ),
    };
  });

  return {
    start,
    peopleCount: people.length,
    chapters,
    sources,
    names: sortByName(people),
  };
};
