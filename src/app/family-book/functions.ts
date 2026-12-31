import {
  parentsOf,
  partnersOf,
  partnershipsOf,
  siblingsOf,
  sortByBirth,
} from '../family-tree/functions';
import { Reference, FamilyTree, LifeEvent, Person } from '../family-tree/models';
import {
  ancestorsOf,
  describeAncestor,
  describeDescendant,
  describeGeneration,
} from '../kinship/functions';
import { Ancestor } from '../kinship/models';
import { currentLocale, translate } from '../language/functions';
import { tellLife } from '../life-story/functions';
import {
  BookChapter,
  BookChild,
  BookFamily,
  BookPerson,
  BookSource,
  Descendant,
  FamilyBook,
} from './models';

export const numberOf = (path: string): number =>
  path.split('').reduce((number, step) => number * 2 + (step === 'm' ? 1 : 0), 1);

const keyOf = ({ title, page, text }: Reference): string => [title, page, text].join('\n');

const isOriginal = ({ isOtherPeoplesTree }: Reference): boolean => !isOtherPeoplesTree;

const listSources = (people: readonly Person[]): readonly BookSource[] => {
  const references = people
    .flatMap((person) => [
      ...person.references,
      ...person.events.flatMap((event) => event.references),
    ])
    .filter(isOriginal);
  const unique = new Map(references.map((reference) => [keyOf(reference), reference]));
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

const createTeller = (
  tree: FamilyTree,
  people: readonly Person[],
  hiddenIds: ReadonlySet<string>,
) => {
  const sources = listSources(people);
  const numbers = new Map(sources.map(({ key, number }) => [key, number]));
  const findNumbers = (references: readonly Reference[]) => [
    ...new Set(references.flatMap((reference) => numbers.get(keyOf(reference)) ?? [])),
  ];
  const tell = (person: Person, number: string, relation: string): BookPerson => ({
    person,
    number,
    relation,
    story: hiddenIds.has(person.id) ? '' : tellLife(tree, person),
    events: person.events
      .filter(saysSomething)
      .map((event) => ({ event, sources: findNumbers(event.references) })),
    notes: person.notes,
    sources: findNumbers(person.references),
  });
  return { sources, tell };
};

const withoutRepeats = ([first, ...others]: readonly BookPerson[]): readonly BookPerson[] => {
  const told = new Set(first.events.map(({ event }) => event.key));
  return [
    first,
    ...others.map((other) => ({
      ...other,
      events: other.events.filter(
        ({ event }) => event.partnerId !== first.person.id || !told.has(event.key),
      ),
    })),
  ];
};

const listMissing = (tree: FamilyTree, children: readonly Ancestor[]): readonly string[] =>
  children.flatMap(({ person }) => {
    const { father, mother } = parentsOf(tree, person);
    if (father && mother) return [];
    if (father) return [translate('familyBook.motherOf', { person: person.name })];
    if (mother) return [translate('familyBook.fatherOf', { person: person.name })];
    return [translate('familyBook.parentsOf', { person: person.name })];
  });

const sortByName = (people: readonly BookChild[]): readonly BookChild[] => {
  const { compare } = new Intl.Collator(currentLocale());
  return [...people].sort(
    ({ person: a }, { person: b }) =>
      compare(a.surname, b.surname) || compare(a.givenName, b.givenName),
  );
};

const groupByGeneration = <T extends { readonly generation: number }>(
  members: readonly T[],
): readonly (readonly T[])[] => [...Map.groupBy(members, ({ generation }) => generation).values()];

const childrenOf = (tree: FamilyTree, person: Person): readonly Person[] =>
  partnershipsOf(tree, person).flatMap(({ children }) => children);

export const writeAncestorsBook = (
  tree: FamilyTree,
  start: Person,
  mostGenerations: number,
  hiddenIds: ReadonlySet<string> = new Set(),
): FamilyBook => {
  const ancestors = ancestorsOf(tree, start).filter(
    ({ generation }) => generation <= mostGenerations,
  );
  const people = ancestors.map(({ person }) => person);
  const { sources, tell } = createTeller(tree, people, hiddenIds);
  const childOf = new Map(ancestors.map(({ path, person }) => [path, person]));
  const generations = groupByGeneration(ancestors);

  const tellCouple = (path: string, parents: readonly Ancestor[]): BookFamily => {
    const child = parents[0].path ? childOf.get(path) : undefined;
    return {
      key: path,
      people: withoutRepeats(
        parents.map(({ person, path: own }) =>
          tell(person, `${numberOf(own)}`, own ? describeAncestor(person.sex, own) : ''),
        ),
      ),
      children: (child
        ? sortByBirth([...siblingsOf(tree, child), child])
        : childrenOf(tree, parents[0].person)
      ).map((person) => ({ person, number: '' })),
    };
  };

  return {
    start,
    peopleCount: people.length,
    chapters: generations.map((members, generation): BookChapter => ({
      generation,
      title: generation > 0 ? describeGeneration(generation) : '',
      families: [...Map.groupBy(members, ({ path }) => path.slice(0, -1))].map(([path, parents]) =>
        tellCouple(path, parents),
      ),
      missing: generation > 0 ? listMissing(tree, generations[generation - 1]) : [],
    })),
    sources,
    names: sortByName(
      ancestors.map(({ person, path }) => ({ person, number: `${numberOf(path)}` })),
    ),
  };
};

// Cousins who marry lead to the same people twice, so everyone keeps the first number they get.
export const descendantsOf = (tree: FamilyTree, start: Person): readonly Descendant[] => {
  const seen = new Set([start.id]);
  const found: Descendant[] = [{ person: start, number: '1', generation: 0 }];
  for (const { person, number, generation } of found) {
    for (const [index, child] of childrenOf(tree, person).entries()) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      found.push({
        person: child,
        number: `${number}.${index + 1}`,
        generation: generation + 1,
      });
    }
  }
  return found;
};

export const writeDescendantsBook = (
  tree: FamilyTree,
  start: Person,
  mostGenerations: number,
  hiddenIds: ReadonlySet<string> = new Set(),
): FamilyBook => {
  const all = descendantsOf(tree, start);
  const numbers = new Map(all.map(({ person, number }) => [person.id, number]));
  const descendants = all.filter(({ generation }) => generation <= mostGenerations);
  const partners = new Map(
    descendants.map(({ person }) => [
      person.id,
      partnersOf(tree, person).filter(({ id }) => !numbers.has(id)),
    ]),
  );
  const everyone = descendants.flatMap(({ person, number }) =>
    [person, ...(partners.get(person.id) ?? [])].map((one) => ({ person: one, number })),
  );
  const people = [...new Map(everyone.map(({ person }) => [person.id, person])).values()];
  const { sources, tell } = createTeller(tree, people, hiddenIds);

  return {
    start,
    peopleCount: people.length,
    chapters: groupByGeneration(descendants).map((members, generation): BookChapter => ({
      generation,
      title: generation > 0 ? translate('familyBook.generation', { number: generation + 1 }) : '',
      families: members.map(({ person, number }) => ({
        key: number,
        people: withoutRepeats([
          tell(person, number, generation > 0 ? describeDescendant(person.sex, generation) : ''),
          ...(partners.get(person.id) ?? []).map((partner) => tell(partner, '', '')),
        ]),
        children: childrenOf(tree, person).map((child) => ({
          person: child,
          number: numbers.get(child.id) ?? '',
        })),
      })),
      missing: [],
    })),
    sources,
    names: sortByName(everyone),
  };
};
