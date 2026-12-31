import { peopleWithIds, sortByBirth, unknownName } from '../family-tree/functions';
import { Reference, Family, FamilyTree, LifeEvent, Note, Person } from '../family-tree/models';
import { Sex } from '../family-tree/types';
import { bySex } from '../kinship-words/functions';
import { translate } from '../language/functions';
import { pairTrees } from '../matching/functions';
import { TreePairs } from '../matching/models';
import { baseNameOf, describeKind } from '../photos/functions';
import { normaliseForSearch } from '../text/functions';
import { onceTags } from './constants';
import { MissingBranch, BranchLink, Comparison, Difference, PersonDifferences } from './models';
import { Agreement } from './types';

type Finding = Omit<Difference, 'key' | 'to'> & { readonly toPath: readonly number[] };

const isDefined = <T>(value: T | undefined): value is T => value !== undefined;

const isWithin = (words: ReadonlySet<string>, others: ReadonlySet<string>): boolean =>
  [...words].every((word) => others.has(word));

const wordsIn = (text: string): ReadonlySet<string> =>
  new Set(
    normaliseForSearch(text)
      .replaceAll('danmark', 'denmark')
      .split(/[^\p{L}\d]+/u)
      .filter(Boolean),
  );

export const compareWords = (mine: string, theirs: string): Agreement => {
  if (!theirs || theirs === mine) return 'same';
  const [myWords, theirWords] = [wordsIn(mine), wordsIn(theirs)];
  if (isWithin(theirWords, myWords)) return 'same';
  if (myWords.size === 0) return 'missing';
  return isWithin(myWords, theirWords) ? 'moreExact' : 'disagrees';
};

export const compareDates = (mine: LifeEvent['date'], theirs: LifeEvent['date']): Agreement => {
  if (!theirs || theirs.text === mine?.text) return 'same';
  if (!mine) return 'missing';
  if (!theirs.span) return mine.span ? 'same' : 'disagrees';
  if (!mine.span) return 'moreExact';
  const [[myStart, myEnd], [theirStart, theirEnd]] = [mine.span, theirs.span];
  if (theirStart > myEnd || theirEnd < myStart) return 'disagrees';
  const isWithinMine = theirStart >= myStart && theirEnd <= myEnd;
  const isWithinTheirs = myStart >= theirStart && myEnd <= theirEnd;
  return isWithinMine && !isWithinTheirs ? 'moreExact' : 'same';
};

const describeEvent = ({ detail, date, place }: LifeEvent): string =>
  [detail, date?.text, place].filter(Boolean).join(', ');

const compareSex = (mine: Sex, theirs: Sex): Agreement => {
  if (theirs === 'unknown' || theirs === mine) return 'same';
  return mine === 'unknown' ? 'missing' : 'disagrees';
};

const describeSex = (sex: Sex): string =>
  bySex(
    sex,
    translate('comparison.male'),
    translate('comparison.female'),
    translate('comparison.notKnown'),
  );

const compareIdentity = (mine: Person, theirs: Person): readonly Finding[] => {
  const place = { from: { ownerId: theirs.id, path: [] }, toPath: [] };
  const myName = mine.name === unknownName() ? '' : mine.name;
  const isNameKnown = mine.otherNames.some(
    ({ name }) => compareWords(name, theirs.name) === 'same',
  );
  const agreements = [
    {
      label: translate('common.name'),
      part: 'NAME',
      mine: myName,
      theirs: theirs.name,
      agreement:
        theirs.name === unknownName() || isNameKnown ? 'same' : compareWords(myName, theirs.name),
    },
    {
      label: translate('common.sex'),
      part: 'SEX',
      mine: mine.sex === 'unknown' ? '' : describeSex(mine.sex),
      theirs: describeSex(theirs.sex),
      agreement: compareSex(mine.sex, theirs.sex),
    },
  ] as const;
  return agreements.flatMap(({ agreement, ...finding }) =>
    agreement === 'same' ? [] : [{ ...finding, ...place, kind: agreement }],
  );
};

const findSameEvent = (theirs: LifeEvent, mine: readonly LifeEvent[]): LifeEvent | undefined => {
  const alike = mine.filter(({ label }) => label === theirs.label);
  const fits = (event: LifeEvent) =>
    compareDates(event.date, theirs.date) !== 'disagrees' &&
    compareWords(event.place, theirs.place) !== 'disagrees' &&
    compareWords(event.detail, theirs.detail) !== 'disagrees';
  return alike.find(fits) ?? (onceTags.includes(theirs.tag) ? alike[0] : undefined);
};

const describeReference = ({ title, page }: Reference): string =>
  [title, page].filter(Boolean).join(', ');

const findNewReferences = (
  mine: readonly Reference[],
  theirs: readonly Reference[],
): readonly Reference[] => {
  if (theirs.length === 0) return [];
  const known = new Set(mine.map(describeReference).map(normaliseForSearch));
  return theirs.filter((reference) => {
    const text = normaliseForSearch(describeReference(reference));
    if (reference.isOtherPeoplesTree || !text || known.has(text)) return false;
    known.add(text);
    return true;
  });
};

const findNewNotes = (mine: readonly Note[], theirs: readonly Note[]): readonly Note[] => {
  if (theirs.length === 0) return [];
  const known = mine.map(({ text }) => normaliseForSearch(text));
  return theirs.filter(
    ({ text }) => !known.some((note) => note.includes(normaliseForSearch(text))),
  );
};

const findNewRemarks = (
  mine: { readonly references: readonly Reference[]; readonly notes: readonly Note[] },
  theirs: { readonly references: readonly Reference[]; readonly notes: readonly Note[] },
  subject: string,
  ownerId: string,
  [fromPath, toPath]: readonly [readonly number[], readonly number[]],
): readonly Finding[] => {
  const describe = (kind: string) =>
    subject
      ? translate('comparison.remarkOnEvent', { kind, subject: subject.toLowerCase() })
      : kind;
  const add = (label: string, text: string, index: number): Finding => ({
    kind: 'missing',
    label: describe(label),
    mine: '',
    theirs: text,
    from: { ownerId, path: [...fromPath, index] },
    toPath,
    part: undefined,
  });
  return [
    ...findNewReferences(mine.references, theirs.references).map((reference) =>
      add(translate('common.source'), describeReference(reference), reference.index),
    ),
    ...findNewNotes(mine.notes, theirs.notes).map(({ text, index }) =>
      add(translate('common.note'), text, index),
    ),
  ];
};

const compareEvent = (theirs: LifeEvent, mine: LifeEvent | undefined): readonly Finding[] => {
  const from = { ownerId: theirs.ownerId, path: [theirs.index] };
  if (!mine) {
    return [
      {
        kind: 'missing',
        label: theirs.label,
        mine: '',
        theirs: describeEvent(theirs),
        from,
        toPath: [],
        part: undefined,
      },
    ];
  }
  const parts = [
    {
      label: theirs.label,
      part: 'DATE',
      mine: mine.date?.text ?? '',
      theirs: theirs.date?.text ?? '',
      agreement: compareDates(mine.date, theirs.date),
    },
    {
      label: translate('comparison.placeOfEvent', { theirs: theirs.label.toLowerCase() }),
      part: 'PLAC',
      mine: mine.place,
      theirs: theirs.place,
      agreement: compareWords(mine.place, theirs.place),
    },
  ] as const;
  const toPath = [mine.index];
  return [
    ...parts.flatMap(({ agreement, ...finding }) =>
      agreement === 'same' ? [] : [{ ...finding, kind: agreement, from, toPath }],
    ),
    ...findNewRemarks(mine, theirs, theirs.label, theirs.ownerId, [from.path, toPath]),
  ];
};

const compareEvents = (
  mine: readonly LifeEvent[],
  theirs: readonly LifeEvent[],
): readonly Finding[] => theirs.flatMap((event) => compareEvent(event, findSameEvent(event, mine)));

const eventsOf = (person: Person): readonly LifeEvent[] =>
  person.events.filter(({ ownerId }) => ownerId === person.id);

const findNewPhotos = (
  mine: Person,
  theirs: Person,
  photos: ReadonlySet<string>,
): readonly Finding[] => {
  const known = new Set(mine.media.map(({ file }) => baseNameOf(file)));
  return theirs.media.flatMap(({ ownerId, index, file, format, title }) =>
    ownerId === theirs.id && index !== undefined && photos.has(file) && !known.has(baseNameOf(file))
      ? [
          {
            kind: 'missing',
            label: describeKind({ file, format }),
            mine: '',
            theirs: title || baseNameOf(file),
            from: { ownerId, path: [index] },
            toPath: [],
            part: undefined,
          },
        ]
      : [],
  );
};

const comparePeople = (
  mine: Person,
  theirs: Person,
  photos: ReadonlySet<string>,
): readonly Finding[] => [
  ...compareIdentity(mine, theirs),
  ...compareEvents(eventsOf(mine), eventsOf(theirs)),
  ...findNewRemarks(mine, theirs, '', theirs.id, [[], []]),
  ...findNewPhotos(mine, theirs, photos),
];

const place = (findings: readonly Finding[], ownerId: string): readonly Difference[] =>
  findings.map(({ toPath, ...finding }) => ({
    ...finding,
    key: [ownerId, finding.label, finding.theirs].join('|'),
    to: { ownerId, path: toPath },
  }));

const describePerson = ({ name, lifespan }: Person): string =>
  [name, lifespan].filter(Boolean).join(', ');

const compareParents = (
  mine: FamilyTree,
  theirs: FamilyTree,
  { people, disagreeingFamilies }: TreePairs,
): ReadonlyMap<string, readonly Finding[]> => {
  const found = new Map<string, readonly Finding[]>();
  for (const [theirId, myId] of disagreeingFamilies) {
    const [their, my] = [theirs.families.get(theirId), mine.families.get(myId)];
    if (!their || !my) continue;
    const findings = (
      [
        [translate('common.father'), 'fatherId'],
        [translate('common.mother'), 'motherId'],
      ] as const
    ).flatMap(([label, slot]): readonly Finding[] => {
      const [theirParent, myParent] = [
        theirs.people.get(their[slot] ?? ''),
        mine.people.get(my[slot] ?? ''),
      ];
      if (!theirParent || !myParent || people.get(theirParent.id) === myParent.id) return [];
      return [
        {
          kind: 'disagrees',
          label,
          mine: describePerson(myParent),
          theirs: describePerson(theirParent),
          from: undefined,
          toPath: [],
          part: undefined,
        },
      ];
    });
    for (const id of their.childIds.map((childId) => people.get(childId)).filter(isDefined)) {
      if (my.childIds.includes(id)) found.set(id, findings);
    }
  }
  return found;
};

const compareFamilies = (
  mine: FamilyTree,
  theirs: FamilyTree,
  { families }: TreePairs,
): ReadonlyMap<string, readonly Difference[]> => {
  const found = new Map<string, readonly Difference[]>();
  for (const [theirId, myId] of families) {
    const [their, my] = [theirs.families.get(theirId), mine.families.get(myId)];
    const ownerId = my?.fatherId ?? my?.motherId;
    if (!their || !my || !ownerId) continue;
    const findings = [
      ...compareEvents(my.events, their.events),
      ...findNewRemarks(my, their, '', theirId, [[], []]),
    ];
    if (findings.length > 0) {
      found.set(ownerId, [...(found.get(ownerId) ?? []), ...place(findings, myId)]);
    }
  }
  return found;
};

const findDetails = (
  mine: FamilyTree,
  theirs: FamilyTree,
  pairs: TreePairs,
  photos: ReadonlySet<string>,
): readonly PersonDifferences[] => {
  const parents = compareParents(mine, theirs, pairs);
  const families = compareFamilies(mine, theirs, pairs);
  return [...pairs.people].flatMap(([theirId, myId]) => {
    const [their, my] = [theirs.people.get(theirId), mine.people.get(myId)];
    if (!their || !my) return [];
    const differences = [
      ...place(comparePeople(my, their, photos), myId),
      ...(families.get(myId) ?? []),
      ...place(parents.get(myId) ?? [], myId),
    ];
    return differences.length > 0 ? [{ person: my, differences }] : [];
  });
};

const familiesOf = (tree: FamilyTree, person: Person): readonly Family[] =>
  [...person.parentFamilyIds, ...person.partnerFamilyIds]
    .map((id) => tree.families.get(id))
    .filter(isDefined);

const membersOf = ({ fatherId, motherId, childIds }: Family): readonly string[] =>
  [fatherId, motherId, ...childIds].filter(isDefined);

const findLink = (
  mine: FamilyTree,
  person: Person,
  families: readonly Family[],
  people: TreePairs['people'],
): BranchLink | undefined => {
  const findKnown = (ids: readonly (string | undefined)[]) =>
    peopleWithIds(
      mine,
      ids.map((id) => people.get(id ?? '')),
    )[0];
  const own = families.filter(({ childIds }) => !childIds.includes(person.id));
  const childhood = families.filter(({ childIds }) => childIds.includes(person.id));
  const candidates: readonly (readonly [string, Person | undefined, boolean?])[] = [
    [
      bySex(
        person.sex,
        translate('common.father'),
        translate('common.mother'),
        translate('common.parent'),
      ),
      findKnown(own.flatMap(({ childIds }) => childIds)),
      true,
    ],
    [
      bySex(
        person.sex,
        translate('common.son'),
        translate('common.daughter'),
        translate('common.child'),
      ),
      findKnown(childhood.flatMap(({ fatherId, motherId }) => [fatherId, motherId])),
    ],
    [
      translate('common.partner'),
      findKnown(own.flatMap(({ fatherId, motherId }) => [fatherId, motherId])),
    ],
    [
      bySex(
        person.sex,
        translate('common.brother'),
        translate('common.sister'),
        translate('common.sibling'),
      ),
      findKnown(childhood.flatMap(({ childIds }) => childIds)),
    ],
  ];
  return candidates.flatMap(([relation, relative, isParent = false]) =>
    relative ? [{ person, relation, relative, isParent }] : [],
  )[0];
};

const findBranches = (
  mine: FamilyTree,
  theirs: FamilyTree,
  { people, disagreeingFamilies }: TreePairs,
  lineIds: ReadonlySet<string>,
): readonly MissingBranch[] => {
  const seen = new Set<string>();
  const collect = (nearest: readonly Person[]): readonly Person[] => {
    const found = nearest.filter(({ id }) => !seen.has(id));
    found.forEach(({ id }) => seen.add(id));
    for (const person of found) {
      const relatives = familiesOf(theirs, person)
        .filter(({ id }) => !disagreeingFamilies.has(id))
        .flatMap((family) => peopleWithIds(theirs, membersOf(family)))
        .filter(({ id }) => !people.has(id));
      for (const relative of relatives) {
        if (seen.has(relative.id)) continue;
        seen.add(relative.id);
        found.push(relative);
      }
    }
    return found;
  };

  const strangers = [...theirs.people.values()].filter(({ id }) => !people.has(id));
  const linkOf = (person: Person) =>
    findLink(
      mine,
      person,
      familiesOf(theirs, person).filter(({ id }) => !disagreeingFamilies.has(id)),
      people,
    );
  const groups = strangers.flatMap((person) => {
    const group = collect([person]);
    return group.length > 0 ? [group] : [];
  });
  const leadsBack = ({ isParent, relative }: BranchLink) => isParent && lineIds.has(relative.id);
  return groups.map((group) => {
    const links = sortByBirth(group)
      .map(linkOf)
      .filter(isDefined)
      .toSorted((a, b) => Number(leadsBack(b)) - Number(leadsBack(a)));
    const nearest = links.map(({ person }) => person);
    group.forEach(({ id }) => seen.delete(id));
    return {
      key: group.map(({ id }) => id).sort()[0],
      links,
      people: links.length > 0 ? collect(nearest) : group,
      isInLine: links.some(leadsBack),
    };
  });
};

export const compareTrees = (
  mine: FamilyTree,
  theirs: FamilyTree,
  lineIds: ReadonlySet<string>,
  photos: ReadonlySet<string>,
): Comparison => {
  const pairs = pairTrees(mine, theirs);
  const branches = findBranches(mine, theirs, pairs, lineIds);
  const known = new Set(pairs.people.values());
  return {
    pairs,
    details: findDetails(mine, theirs, pairs, photos).toSorted(
      (a, b) => Number(lineIds.has(b.person.id)) - Number(lineIds.has(a.person.id)),
    ),
    branches: branches
      .filter(({ links }) => links.length > 0)
      .toSorted(
        (a, b) => Number(b.isInLine) - Number(a.isInLine) || b.people.length - a.people.length,
      ),
    onlyHere: sortByBirth([...mine.people.values()].filter(({ id }) => !known.has(id))),
    unconnected: branches.filter(({ links }) => links.length === 0).flatMap(({ people }) => people),
  };
};
