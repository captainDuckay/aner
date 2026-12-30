import { evidenceLevels } from '../family-tree/constants';
import { FamilyTree, Person } from '../family-tree/models';
import { ancestorsOf } from '../kinship/functions';
import { RelationFinder } from '../kinship/types';
import { currentLanguage, translate } from '../language/functions';
import { normaliseForSearch } from '../text/functions';
import { PeopleFilter, PersonRow, Sorting } from './models';

export const buildRows = (
  tree: FamilyTree,
  start: Person,
  relationOf: RelationFinder,
): readonly PersonRow[] => {
  const generations = new Map(
    ancestorsOf(tree, start).map(({ person, generation }) => [person.id, generation]),
  );
  return [...tree.people.values()].map((person) => {
    const relation = relationOf(person);
    const generation = generations.get(person.id);
    const birthPlace = person.birth?.place ?? '';
    return {
      person,
      born: person.birth?.date?.text ?? '',
      birthPlace,
      died: person.death?.date?.text ?? (person.isDeceased ? translate('common.dateNotKnown') : ''),
      relation,
      sortKeys: {
        name: person.name,
        born: person.birth?.date?.sortValue ?? Number.POSITIVE_INFINITY,
        birthPlace,
        died: person.death?.date?.sortValue ?? Number.POSITIVE_INFINITY,
        relation: generation ?? (relation ? tree.people.size : Number.POSITIVE_INFINITY),
        evidence: person.evidence
          ? evidenceLevels.indexOf(person.evidence)
          : Number.POSITIVE_INFINITY,
      },
    };
  });
};

const isEmptyKey = (key: string | number): boolean =>
  key === '' || key === Number.POSITIVE_INFINITY;

const compareKeys = (a: string | number, b: string | number, order: Intl.Collator): number =>
  typeof a === 'number' && typeof b === 'number' ? a - b : order.compare(String(a), String(b));

export const filterRows = (
  rows: readonly PersonRow[],
  { text, evidence, onlyAncestors }: PeopleFilter,
  ancestorIds: ReadonlySet<string>,
): readonly PersonRow[] => {
  const words = normaliseForSearch(text).split(/\s+/).filter(Boolean);
  return rows.filter(({ person, birthPlace }) => {
    const searchable = `${person.searchText} ${normaliseForSearch(birthPlace)}`;
    return (
      words.every((word) => searchable.includes(word)) &&
      (!evidence || person.evidence === evidence) &&
      (!onlyAncestors || ancestorIds.has(person.id))
    );
  });
};

export const sortRows = (
  rows: readonly PersonRow[],
  { column, isDescending }: Sorting,
  languages: readonly string[] = [currentLanguage(), ...navigator.languages],
): readonly PersonRow[] => {
  const order = new Intl.Collator([...languages]);
  return [...rows].sort((a, b) => {
    const [first, second] = [a.sortKeys[column], b.sortKeys[column]];
    if (isEmptyKey(first) || isEmptyKey(second)) {
      return Number(isEmptyKey(first)) - Number(isEmptyKey(second));
    }
    return compareKeys(first, second, order) * (isDescending ? -1 : 1);
  });
};

export const splitIntoParts = <T>(items: readonly T[], size: number): readonly (readonly T[])[] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
