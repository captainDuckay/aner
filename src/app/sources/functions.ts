import { sortByBirth, titleOfSource } from '../family-tree/functions';
import { Citation, FamilyTree, Person } from '../family-tree/models';
import { referencedId, toPlainText, valueOf } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { currentLocale, translate } from '../language/functions';
import { normaliseForSearch } from '../text/functions';
import { FamilySource, SourceFact, SourceUse } from './models';

interface Finding {
  readonly source: string;
  readonly title: string;
  readonly person: Person;
  readonly fact: SourceFact;
}

const collectReferences = (records: GedcomRecords, found = new Set<string>()): Set<string> => {
  for (const { tag, value, children } of records) {
    if (tag === 'SOUR' && value) found.add(referencedId(value));
    collectReferences(children, found);
  }
  return found;
};

export const findUnusedSources = (records: GedcomRecords): readonly GedcomRecord[] => {
  const used = collectReferences(records);
  return records.filter(({ tag, id }) => tag === 'SOUR' && id && !used.has(id));
};

const keyOf = ({ sourceId, title }: Citation): string =>
  sourceId ?? `text ${normaliseForSearch(title)}`;

const findFindings = (tree: FamilyTree, person: Person): readonly Finding[] => {
  const describe = (ownerKey: string, label: string, citations: readonly Citation[]) =>
    citations.map((citation) => ({
      source: keyOf(citation),
      title: citation.title,
      person,
      fact: {
        key: `${ownerKey}-${citation.index}`,
        label,
        page: [citation.page, citation.link].filter(Boolean).join(' '),
      },
    }));
  return [
    ...person.events.flatMap(({ key, label, citations }) => describe(key, label, citations)),
    ...describe(person.id, translate('sources.aboutThePerson'), person.citations),
    ...person.partnerFamilyIds.flatMap((id) =>
      describe(id, translate('common.aboutFamily'), tree.families.get(id)?.citations ?? []),
    ),
  ];
};

const groupByPerson = (findings: readonly Finding[]): readonly SourceUse[] => {
  const byPerson = Map.groupBy(findings, ({ person }) => person);
  return sortByBirth([...byPerson.keys()]).map((person) => ({
    person,
    facts: byPerson.get(person)?.map(({ fact }) => fact) ?? [],
  }));
};

const describeUse = (findings: readonly Finding[]) => ({
  uses: groupByPerson(findings),
  factCount: new Set(findings.map(({ fact }) => fact.key)).size,
});

export const listSources = (records: GedcomRecords, tree: FamilyTree): readonly FamilySource[] => {
  const findings = Map.groupBy(
    [...tree.people.values()].flatMap((person) => findFindings(tree, person)),
    ({ source }) => source,
  );
  const used = collectReferences(records);
  const kept = records.flatMap((record): readonly FamilySource[] =>
    record.tag === 'SOUR' && record.id
      ? [
          {
            key: record.id,
            id: record.id,
            title: titleOfSource(record),
            author: toPlainText(valueOf(record, 'AUTH')),
            publisher: toPlainText(valueOf(record, 'PUBL')),
            isUsed: used.has(record.id),
            ...describeUse(findings.get(record.id) ?? []),
          },
        ]
      : [],
  );
  const known = new Set(kept.map(({ key }) => key));
  const written = [...findings].flatMap(([key, found]): readonly FamilySource[] =>
    known.has(key)
      ? []
      : [
          {
            key,
            id: undefined,
            title: found[0].title,
            author: '',
            publisher: '',
            isUsed: true,
            ...describeUse(found),
          },
        ],
  );
  const { compare } = new Intl.Collator(currentLocale(), { numeric: true });
  return [...kept, ...written].sort(
    (a, b) => b.factCount - a.factCount || compare(a.title, b.title),
  );
};

export const filterSources = (
  sources: readonly FamilySource[],
  text: string,
): readonly FamilySource[] => {
  const words = normaliseForSearch(text).split(' ').filter(Boolean);
  return sources.filter(({ title, author, publisher }) => {
    const searched = normaliseForSearch(`${title} ${author} ${publisher}`);
    return words.every((word) => searched.includes(word));
  });
};
