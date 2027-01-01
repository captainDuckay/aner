import { addedTag } from '../change-dates/constants';
import { readHighlights } from '../copy-highlights/functions';
import { parseDate } from '../dates/functions';
import {
  childWithTag,
  childrenWithTag,
  dateOf,
  readPlace,
  referencedId,
  toPlainText,
  valueOf,
} from '../gedcom/functions';
import { fileNumberType, voidPointer } from '../gedcom-versions/constants';
import { phraseTag } from '../gedcom-versions/functions';
import { GedcomRecord, RecordPlace } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { currentLanguage, translate } from '../language/functions';
import { isSearch, readSearches } from '../searches/functions';
import { normaliseForSearch } from '../text/functions';
import {
  associateLabels,
  associateLabelsBack,
  associateWords,
  birthTags,
  bothByBirth,
  deathTags,
  doubtWords,
  doubts,
  eventLabels,
  longestLikelyLifeYears,
  parentKindWords,
  parentRoles,
  upbringings,
  nameChangeWords,
  nameKindLabels,
  withoutDoubt,
} from './constants';
import {
  Associate,
  Reference,
  Crop,
  Family,
  FamilyTree,
  LifeEvent,
  Media,
  Note,
  ParentKinds,
  ParentLink,
  Partnership,
  Person,
  Position,
  OtherName,
  SourceCopy,
} from './models';
import { Doubt, Evidence, ParentKind, Sex, NameKind } from './types';

export const unknownName = (): string => translate('familyTree.nameUnknown');
export const privateName = (): string => translate('familyTree.privatePerson');

export const isConfidential = (record: GedcomRecord): boolean =>
  /privacy|confidential/i.test(valueOf(record, 'RESN'));

type RecordIndex = ReadonlyMap<string, GedcomRecord>;

interface Reading<T> {
  readonly basis: readonly unknown[];
  readonly result: T;
}

const tagsBeforeLife = birthTags.length;

const treeCopyPattern = /smart match|discovery/i;
// Ancestry and Family Tree Maker write _LINK, and Findmypast writes REF.
const recordLinkTags: ReadonlySet<string> = new Set(['_LINK', 'REF', 'WWW', '_URL', 'URL']);
const sourceNotePattern =
  /\b(?:kilde(?:r|bevis)?|source)\s*:|https?:\/\/|\bfolketælling|\bkontraministerialbog|\bKB \d{4}|\blink-lives\b/i;

const familyReadings = new WeakMap<GedcomRecord, Reading<Family>>();
const personReadings = new WeakMap<GedcomRecord, Reading<Person>>();
let latestSharedRecords: GedcomRecords = [];

const haveSameItems = (first: readonly unknown[], second: readonly unknown[]): boolean =>
  first.length === second.length && first.every((item, index) => item === second[index]);

// An edit replaces only the records it changes. Everyone else can keep what was read before,
// which is what keeps editing quick in trees with thousands of people.
const readOnce = <T>(
  readings: WeakMap<GedcomRecord, Reading<T>>,
  record: GedcomRecord,
  sources: readonly unknown[],
  read: () => T,
): T => {
  const basis = [currentLanguage(), ...sources];
  const known = readings.get(record);
  if (known && haveSameItems(known.basis, basis)) return known.result;
  const result = read();
  readings.set(record, { basis, result });
  return result;
};

const findSharedRecords = (records: GedcomRecords): GedcomRecords => {
  const shared = records.filter(({ tag }) => tag !== 'INDI' && tag !== 'FAM');
  if (!haveSameItems(shared, latestSharedRecords)) latestSharedRecords = shared;
  return latestSharedRecords;
};

const isDefined = <T>(value: T | undefined): value is T => value !== undefined;

const referencedIds = (record: GedcomRecord, tag: string): readonly string[] =>
  childrenWithTag(record, tag).map(({ value }) => referencedId(value));

const noteTags = ['NOTE', 'SNOTE'];

const readOwnText = ({ value }: GedcomRecord): string => (value === voidPointer ? '' : value);

const readNotes = (record: GedcomRecord, index: RecordIndex): readonly Note[] =>
  record.children
    .map((child, position) => ({
      index: position,
      text:
        noteTags.includes(child.tag) && !isSearch(child)
          ? toPlainText(index.get(referencedId(child.value))?.value ?? readOwnText(child))
          : '',
    }))
    .filter(({ text }) => text);

// Findmypast leaves the source without a name, and tells it in the middle of the reference.
const recordSetPattern = /(?:^|;)\s*record set:\s*([^;]+)/i;
const censusPattern = /(?:^|;)\s*year:\s*(\d{4});\s*census place:/i;

const nameFromReference = (reference: string): string => {
  const [, recordSet = ''] = recordSetPattern.exec(reference) ?? [];
  const [, censusYear] = censusPattern.exec(reference) ?? [];
  return (
    toPlainText(recordSet) || (censusYear ? `${translate('familyTree.census')} ${censusYear}` : '')
  );
};

const nameOfSource = (source: GedcomRecord): string =>
  toPlainText(valueOf(source, 'TITL') || valueOf(source, 'ABBR') || valueOf(source, 'NAME'));

export const titleOfSource = (source: GedcomRecord): string =>
  nameOfSource(source) || translate('common.untitledSource');

export const titleOfReference = (
  reference: GedcomRecord,
  source: GedcomRecord | undefined,
): string => {
  const name = source ? nameOfSource(source) : toPlainText(readOwnText(reference));
  return (
    name || nameFromReference(valueOf(reference, 'PAGE')) || translate('common.untitledSource')
  );
};

const readAncestryLink = (id: string): string => {
  const [, collection, entry] = /^\d+,(\d+)::([1-9]\d*)$/.exec(id) ?? [];
  return collection
    ? `https://search.ancestry.com/cgi-bin/sse.dll?indiv=1&dbid=${collection}&h=${entry}`
    : '';
};

const readRecordLink = (reference: GedcomRecord): string =>
  reference.children.find(
    ({ tag, value }) =>
      recordLinkTags.has(tag) && /^https?:\/\//i.test(value) && URL.canParse(value),
  )?.value ?? readAncestryLink(valueOf(reference, '_APID'));

const readCopies = (
  reference: GedcomRecord,
  source: GedcomRecord | undefined,
  { ownerId, path }: RecordPlace,
  index: RecordIndex,
): readonly SourceCopy[] => {
  const readFrom = (record: GedcomRecord): readonly SourceCopy[] =>
    readMedia(record, index).map((media) => {
      const link = record.children[media.index ?? -1];
      return {
        ...media,
        key: [ownerId, ...path, media.key].join('-'),
        index: undefined,
        position: record === reference ? media.index : undefined,
        highlights: readHighlights(link),
        addedOn: parseDate(valueOf(link, addedTag)),
      };
    });
  const own = readFrom(reference);
  const ownFiles = new Set(own.map(({ file }) => file));
  return [...own, ...(source ? readFrom(source) : []).filter(({ file }) => !ownFiles.has(file))];
};

const readReference = (record: GedcomRecord, place: RecordPlace, index: RecordIndex): Reference => {
  const source = index.get(referencedId(record.value));
  const data = childWithTag(record, 'DATA');
  const text = valueOf(data, 'TEXT') || valueOf(record, 'TEXT');
  const page = valueOf(record, 'PAGE');
  const link = readRecordLink(record);
  const origin = `${valueOf(record, 'EVEN')} ${valueOf(source, '_TYPE')} ${text}`;
  return {
    ...place,
    index: place.path.at(-1) ?? 0,
    sourceId: source?.id,
    title: titleOfReference(record, source),
    publisher: [valueOf(source, 'AUTH'), valueOf(source, 'PUBL')]
      .map(toPlainText)
      .filter(Boolean)
      .join(', '),
    page: toPlainText(page),
    text: toPlainText(text),
    link: `${page} ${text}`.includes(link) ? '' : link,
    isOtherPeoplesTree: treeCopyPattern.test(origin),
    copies: readCopies(record, source, place, index),
  };
};

const readReferences = (
  record: GedcomRecord,
  { ownerId, path }: RecordPlace,
  index: RecordIndex,
): readonly Reference[] =>
  record.children.flatMap((child, position) =>
    child.tag === 'SOUR'
      ? [readReference(child, { ownerId, path: [...path, position] }, index)]
      : [],
  );

const readAddress = (record: GedcomRecord): string => {
  const address = childWithTag(record, 'ADDR');
  const parts = [
    address?.value ?? '',
    ...['ADR1', 'ADR2', 'POST', 'CITY', 'CTRY'].map((tag) => valueOf(address, tag)),
  ];
  return toPlainText(parts.filter(Boolean).join(', '));
};

const readDegrees = (value: string): number =>
  /^[NSEW]?-?\d+(?:\.\d+)?$/.test(value)
    ? Number(value.replace(/^[NE]/, '').replace(/^[SW]/, '-'))
    : Number.NaN;

const readPosition = (event: GedcomRecord): Position | undefined => {
  const map = childWithTag(childWithTag(event, 'PLAC'), 'MAP');
  const [longitude, latitude] = ['LONG', 'LATI'].map((tag) => readDegrees(valueOf(map, tag)));
  const isPosition = Math.abs(longitude) <= 180 && Math.abs(latitude) <= 90;
  return isPosition && (longitude || latitude) ? { longitude, latitude } : undefined;
};

const readAge = (event: GedcomRecord): string =>
  valueOf(event, 'AGE') || valueOf(childWithTag(event, 'AGE'), 'PHRASE');

const readEvent = (
  record: GedcomRecord,
  ownerId: string,
  position: number,
  index: RecordIndex,
): LifeEvent => {
  const type = valueOf(record, 'TYPE');
  return {
    key: `${ownerId}-${position}`,
    ownerId,
    index: position,
    tag: record.tag,
    label: describeEventKind(record.tag, type),
    detail: record.value === 'Y' ? '' : toPlainText(record.value),
    date: parseDate(dateOf(record)),
    place: readPlace(record),
    position: readPosition(record),
    address: readAddress(record),
    age: readAge(record),
    cause: toPlainText(valueOf(record, 'CAUS')),
    notes: readNotes(record, index),
    references: readReferences(record, { ownerId, path: [position] }, index),
    partnerId: undefined,
  };
};

export const isNameChange = (type: string): boolean =>
  nameChangeWords.includes(type.trim().toLowerCase());

export const describeEventKind = (tag: string, type: string): string => {
  if (tag === 'EVEN' && isNameChange(type)) return translate('familyTree.nameChange');
  return type && !(type in eventLabels) ? type : translate(eventLabels[type || tag]);
};

const readEvents = (record: GedcomRecord, index: RecordIndex): readonly LifeEvent[] =>
  record.children.flatMap((child, position) =>
    child.tag in eventLabels ? [readEvent(child, record.id ?? '', position, index)] : [],
  );

const naturalOrder = ({ tag }: LifeEvent): number => {
  if (birthTags.includes(tag)) return birthTags.indexOf(tag) - tagsBeforeLife;
  return deathTags.indexOf(tag) + 1;
};

const compareEvents = (a: LifeEvent, b: LifeEvent): number => {
  const [first, second] = [naturalOrder(a), naturalOrder(b)];
  const isUndatedPair = a.date?.year === undefined || b.date?.year === undefined;
  if (isUndatedPair) return first - second;
  return (a.date?.sortValue ?? 0) - (b.date?.sortValue ?? 0) || first - second;
};

const sortEvents = (events: readonly LifeEvent[]): readonly LifeEvent[] => {
  const dated = events.filter(({ date }) => date?.year !== undefined).sort(compareEvents);
  const undatedEvents = events.filter(({ date }) => date?.year === undefined);
  const start = undatedEvents.filter((event) => naturalOrder(event) < 0).sort(compareEvents);
  const end = undatedEvents.filter((event) => naturalOrder(event) >= 0).sort(compareEvents);
  return [...start, ...dated, ...end];
};

const findVitalEvent = (
  events: readonly LifeEvent[],
  tags: readonly string[],
): LifeEvent | undefined => {
  const candidates = tags.flatMap((tag) => events.filter((event) => event.tag === tag));
  return candidates.find(({ date }) => date?.year !== undefined) ?? candidates[0];
};

const describeBirth = (birth: LifeEvent | undefined): string => {
  if (!birth?.date) return '';
  return birth.tag === 'BIRT'
    ? birth.date.shortText
    : translate('familyTree.baptisedShort', { birth: birth.date.shortText });
};

const describeDeath = (death: LifeEvent | undefined): string => {
  if (!death?.date) return '';
  return death.tag === 'DEAT'
    ? death.date.shortText
    : translate('familyTree.buriedShort', { death: death.date.shortText });
};

const describeLifespan = (
  birth: LifeEvent | undefined,
  death: LifeEvent | undefined,
  isDeceased: boolean,
): string => {
  const [born, died] = [describeBirth(birth), describeDeath(death)];
  if (!born && !died) return isDeceased ? translate('familyTree.datesUnknown') : '';
  if (!isDeceased)
    return birth?.tag === 'BIRT' ? translate('familyTree.bornShort', { born }) : born;
  return `${born || '?'} – ${died || '?'}`;
};

const assessEvidence = (references: readonly Reference[], notes: readonly Note[]): Evidence => {
  if (references.some(({ isOtherPeoplesTree }) => !isOtherPeoplesTree)) return 'cited';
  if (notes.some(({ text }) => sourceNotePattern.test(text))) return 'noted';
  return references.length > 0 ? 'otherTrees' : 'none';
};

const readSex = (record: GedcomRecord): Sex => {
  const sexes: Readonly<Record<string, Sex>> = { M: 'male', F: 'female' };
  return sexes[valueOf(record, 'SEX')] ?? 'unknown';
};

const readCrop = (link: GedcomRecord): Crop | undefined => {
  const crop = childWithTag(link, 'CROP');
  const [left, top, width, height] = ['LEFT', 'TOP', 'WIDTH', 'HEIGHT'].map(
    (tag) => Number(valueOf(crop, tag)) || 0,
  );
  return width > 0 && height > 0 ? { left, top, width, height } : undefined;
};

const readMedia = (record: GedcomRecord, index: RecordIndex): readonly Media[] => {
  const ownerId = record.id ?? '';
  return record.children.flatMap((link, position) => {
    if (link.tag !== 'OBJE') return [];
    const media = index.get(referencedId(link.value)) ?? link;
    return childrenWithTag(media, 'FILE')
      .filter(({ value }) => value.trim())
      .map((file, part) => ({
        key: `${ownerId}-${position}-${part}`,
        ownerId,
        index: position,
        title: toPlainText(
          valueOf(link, 'TITL') || valueOf(media, 'TITL') || valueOf(file, 'TITL'),
        ),
        file: file.value.trim(),
        format: valueOf(file, 'FORM') || valueOf(media, 'FORM'),
        isPreferred: valueOf(link, '_PRIM') === 'Y',
        crop: readCrop(link),
      }));
  });
};

const readEventMedia = (record: GedcomRecord, index: RecordIndex): readonly Media[] =>
  record.children.flatMap((event, position) =>
    event.tag in eventLabels
      ? readMedia(event, index).map((media) => ({
          ...media,
          key: `${record.id}-${position}${media.key}`,
          ownerId: record.id ?? '',
          index: undefined,
        }))
      : [],
  );

export const partnerIdIn = (family: Family, personId: string): string | undefined =>
  family.fatherId === personId ? family.motherId : family.fatherId;

interface FamilyLinks {
  readonly families: ReadonlyMap<string, Family>;
  readonly parentFamilyIds: ReadonlyMap<string, readonly string[]>;
  readonly disprovedFamilyIds: ReadonlyMap<string, readonly string[]>;
  readonly partnerFamilyIds: ReadonlyMap<string, readonly string[]>;
}

const groupFamilies = (
  families: Iterable<Family>,
  membersOf: (family: Family) => readonly (string | undefined)[],
): ReadonlyMap<string, readonly string[]> => {
  const groups = new Map<string, string[]>();
  for (const family of families) {
    for (const member of membersOf(family)) {
      if (member) groups.set(member, [...(groups.get(member) ?? []), family.id]);
    }
  }
  return groups;
};

const orderFamilies = (
  linked: readonly string[] = [],
  preferredOrder: readonly string[],
): readonly string[] => [
  ...new Set([...preferredOrder.filter((id) => linked.includes(id)), ...linked]),
];

// Some programs write "Philip/Windsor/", without a space before the surname.
const formatName = (value: string): string =>
  value
    .replace(/(['’])\//g, '$1')
    .replaceAll('/', ' ')
    .replace(/\s+/g, ' ')
    .replaceAll(' ,', ',')
    .trim();

// Titles are often written beside the name, sometimes in brackets.
const readFullName = (nameRecord: GedcomRecord | undefined): string => {
  const name = formatName(nameRecord?.value ?? '');
  const [prefix, suffix] = ['NPFX', 'NSFX'].map((tag) => {
    const title = valueOf(nameRecord, tag)
      .replace(/[[\]()<>/]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return name.toLowerCase().includes(title.toLowerCase()) ? '' : title;
  });
  const start = [prefix, name].filter(Boolean).join(' ');
  return prefix || suffix ? [start, suffix].filter(Boolean).join(', ') : '';
};

export const readNameKind = (
  name: GedcomRecord,
): { readonly kind: NameKind | undefined; readonly words: string } => {
  const type = childWithTag(name, 'TYPE');
  const written = toPlainText(type?.value ?? '');
  const kind = (Object.keys(nameKindLabels) as NameKind[]).find(
    (candidate) => candidate === written.toLowerCase(),
  );
  return { kind, words: toPlainText(valueOf(type, 'PHRASE')) || (kind ? '' : written) };
};

const describeNameKind = (name: GedcomRecord): string => {
  const { kind, words } = readNameKind(name);
  return words || (kind && kind !== 'other' ? translate(nameKindLabels[kind]) : '');
};

const readOtherNames = (person: GedcomRecord): readonly OtherName[] => {
  const [first, ...others] = person.children.flatMap((record, index) =>
    record.tag === 'NAME' ? [{ record, index }] : [],
  );
  const beside = (name: string, kind = ''): OtherName => ({ name, kind, index: undefined });
  return [
    beside(readFullName(first?.record)),
    ...others.map(({ record, index }) => ({
      name: formatName(record.value),
      kind: describeNameKind(record),
      index,
    })),
    ...childrenWithTag(person, 'ALIA')
      .filter(({ value }) => !value.startsWith('@'))
      .map(({ value }) => beside(formatName(toPlainText(value)))),
    beside(valueOf(first?.record, '_MARNM'), translate(nameKindLabels.married)),
    beside(valueOf(first?.record, 'NICK')),
    beside(valueOf(first?.record, '_AKA'), translate(nameKindLabels.aka)),
  ].filter(({ name }) => name);
};

export const describeOtherName = ({ name, kind }: OtherName): string =>
  kind ? `${name} (${kind})` : name;

const readAssociate = (record: GedcomRecord, index: number | undefined): Associate => {
  const text = toPlainText(
    valueOf(childWithTag(record, 'ROLE'), 'PHRASE') ||
      valueOf(record, 'RELA') ||
      valueOf(record, 'ROLE'),
  )
    .split('@')[0]
    .trim();
  return {
    personId: referencedId(record.value),
    index,
    role: associateWords[text.toLowerCase()],
    text,
  };
};

const readAssociates = (person: GedcomRecord, index: RecordIndex): readonly Associate[] =>
  person.children
    .flatMap((child, position) =>
      child.tag === 'ASSO'
        ? [readAssociate(child, position)]
        : childrenWithTag(child, 'ASSO').map((record) => readAssociate(record, undefined)),
    )
    .filter(({ personId }) => index.has(personId));

// The number a person has in the program the file came from.
const readFileNumber = (record: GedcomRecord): string =>
  valueOf(record, 'RIN') ||
  (childrenWithTag(record, 'EXID')
    .find((number) => valueOf(number, 'TYPE').startsWith(`${fileNumberType}RIN`))
    ?.value.trim() ??
    '');

const readPerson = (record: GedcomRecord, index: RecordIndex, links: FamilyLinks): Person => {
  const id = record.id ?? '';
  const nameRecord = childWithTag(record, 'NAME');
  const surname =
    /\/([^/]*)\//.exec(nameRecord?.value ?? '')?.[1].trim() ?? valueOf(nameRecord, 'SURN');
  const isHidden = !nameRecord && isConfidential(record);
  const name = formatName(nameRecord?.value ?? '') || (isHidden ? privateName() : unknownName());
  const partnerFamilyIds = orderFamilies(
    links.partnerFamilyIds.get(id),
    referencedIds(record, 'FAMS'),
  );

  const ownEvents = readEvents(record, index);
  const partnerFamilies = partnerFamilyIds
    .map((family) => links.families.get(family))
    .filter(isDefined);
  const sharedEvents = partnerFamilies.flatMap((family) =>
    family.events.map((event) => ({ ...event, partnerId: partnerIdIn(family, id) })),
  );
  const events = sortEvents([...ownEvents, ...sharedEvents]);

  const birth = findVitalEvent(ownEvents, birthTags);
  const death = findVitalEvent(ownEvents, deathTags);
  const bornTooLongAgo =
    birth?.date?.year !== undefined &&
    birth.date.era === 'common' &&
    birth.date.year + longestLikelyLifeYears < new Date().getFullYear();
  const isDeceased = death !== undefined || bornTooLongAgo;
  const lifespan = describeLifespan(birth, death, isDeceased);

  const notes = readNotes(record, index);
  const references = readReferences(record, { ownerId: id, path: [] }, index);
  const otherNames = readOtherNames(record);

  const parentFamilyIds = orderFamilies(
    links.parentFamilyIds.get(id),
    referencedIds(record, 'FAMC'),
  );
  const disprovedFamilyIds = links.disprovedFamilyIds.get(id) ?? [];

  return {
    id,
    externalId: readFileNumber(record),
    name,
    givenName: surname ? formatName((nameRecord?.value ?? '').replace(/\/[^/]*\//, '')) : name,
    surname,
    otherNames,
    associates: readAssociates(record, index),
    sex: readSex(record),
    events,
    birth,
    death,
    isDeceased,
    lifespan,
    occupation: ownEvents.find(({ tag, detail }) => tag === 'OCCU' && detail)?.detail ?? '',
    notes,
    searches: readSearches(record),
    references,
    media: [
      ...readMedia(record, index),
      ...readEventMedia(record, index),
      ...partnerFamilies.flatMap(({ media }) => media),
    ],
    parentFamilyIds,
    disprovedFamilyIds,
    parentLinks: new Map(
      [...parentFamilyIds, ...disprovedFamilyIds].flatMap((familyId) => {
        const link = readParentLink(record, familyId, index);
        return link.doubt || link.note ? [[familyId, link] as const] : [];
      }),
    ),
    parentKinds: new Map(
      parentFamilyIds.flatMap((familyId) => {
        const family = links.families.get(familyId);
        const kinds = family && readParentKinds(record, family);
        return kinds && !areByBirth(kinds) ? [[familyId, kinds] as const] : [];
      }),
    ),
    partnerFamilyIds,
    evidence: isHidden
      ? undefined
      : assessEvidence(
          [...references, ...events.flatMap((event) => event.references)],
          [...notes, ...events.flatMap((event) => event.notes)],
        ),
    searchText: normaliseForSearch(
      [name, ...otherNames.map((other) => other.name), lifespan].join(' '),
    ),
  };
};

const readKind = (record: GedcomRecord | undefined, tag: string): ParentKind | undefined =>
  parentKindWords[valueOf(record, tag).trim().toLowerCase()];

const readChildKinds = (family: GedcomRecord): ReadonlyMap<string, Partial<ParentKinds>> =>
  new Map(
    childrenWithTag(family, 'CHIL').flatMap((child) => {
      const [father, mother] = ['_FREL', '_MREL'].map((tag) => readKind(child, tag));
      return father || mother ? [[referencedId(child.value), { father, mother }] as const] : [];
    }),
  );

const readAdoption = (person: GedcomRecord, familyId: string): Partial<ParentKinds> => {
  const adopter = childrenWithTag(person, 'ADOP')
    .flatMap((event) => childrenWithTag(event, 'FAMC'))
    .find(({ value }) => referencedId(value) === familyId);
  const who = adopter && valueOf(adopter, 'ADOP').toUpperCase();
  return {
    father: adopter && who !== 'WIFE' ? 'adopted' : undefined,
    mother: adopter && who !== 'HUSB' ? 'adopted' : undefined,
  };
};

const areByBirth = ({ father, mother }: ParentKinds): boolean =>
  father === 'birth' && mother === 'birth';

const readParentKinds = (person: GedcomRecord, family: Family): ParentKinds => {
  const link = childrenWithTag(person, 'FAMC').find(
    ({ value }) => referencedId(value) === family.id,
  );
  const both = readKind(link, 'PEDI');
  const each = family.parentKinds.get(person.id ?? '');
  const adopted = readAdoption(person, family.id);
  return {
    father: each?.father ?? both ?? adopted.father ?? 'birth',
    mother: each?.mother ?? both ?? adopted.mother ?? 'birth',
  };
};

export const readDoubt = (link: GedcomRecord): Doubt | undefined => {
  const status = valueOf(link, 'STAT').trim().toLowerCase();
  return doubts.find((doubt) => doubtWords[doubt] === status);
};

const readParentLink = (person: GedcomRecord, familyId: string, index: RecordIndex): ParentLink => {
  const links = childrenWithTag(person, 'FAMC').filter(
    ({ value }) => referencedId(value) === familyId,
  );
  const remarks = links.flatMap((link) => [
    valueOf(childWithTag(link, 'STAT'), phraseTag),
    ...readNotes(link, index).map(({ text }) => text),
  ]);
  return {
    doubt: links.map(readDoubt).find(isDefined),
    note: remarks.filter(Boolean).join('\n\n'),
  };
};

// Read from the children, because a family does not have to list a child that is not its own.
const findDisprovedChildren = (records: GedcomRecords): ReadonlyMap<string, readonly string[]> => {
  const found = new Map<string, string[]>();
  for (const { tag, id, children } of records) {
    if (tag !== 'INDI' || !id) continue;
    for (const link of children) {
      if (link.tag !== 'FAMC' || readDoubt(link) !== 'disproved') continue;
      const familyId = referencedId(link.value);
      found.set(familyId, [...new Set([...(found.get(familyId) ?? []), id])]);
    }
  }
  return found;
};

const readFamily = (
  record: GedcomRecord,
  index: RecordIndex,
  disprovedChildIds: readonly string[],
): Family => ({
  id: record.id ?? '',
  fatherId: referencedIds(record, 'HUSB').find((id) => index.has(id)),
  motherId: referencedIds(record, 'WIFE').find((id) => index.has(id)),
  childIds: referencedIds(record, 'CHIL').filter(
    (id) => index.has(id) && !disprovedChildIds.includes(id),
  ),
  disprovedChildIds,
  parentKinds: readChildKinds(record),
  events: readEvents(record, index),
  notes: readNotes(record, index),
  references: readReferences(record, { ownerId: record.id ?? '', path: [] }, index),
  media: [...readMedia(record, index), ...readEventMedia(record, index)],
});

export const buildFamilyTree = (records: GedcomRecords): FamilyTree => {
  const index = new Map(records.flatMap((record) => (record.id ? [[record.id, record]] : [])));
  const shared = findSharedRecords(records);
  const disproved = findDisprovedChildren(records);
  const families = new Map(
    records
      .filter(({ tag }) => tag === 'FAM')
      .map((record) => {
        const members = record.children.map(({ value }) => index.has(referencedId(value)));
        const disprovedIds = disproved.get(record.id ?? '') ?? [];
        return readOnce(familyReadings, record, [shared, ...members, ...disprovedIds], () =>
          readFamily(record, index, disprovedIds),
        );
      })
      .map((family) => [family.id, family]),
  );
  const links: FamilyLinks = {
    families,
    parentFamilyIds: groupFamilies(families.values(), ({ childIds }) => childIds),
    disprovedFamilyIds: groupFamilies(
      families.values(),
      ({ disprovedChildIds }) => disprovedChildIds,
    ),
    partnerFamilyIds: groupFamilies(families.values(), ({ fatherId, motherId }) => [
      fatherId,
      motherId,
    ]),
  };
  const people = new Map(
    records
      .filter(({ tag }) => tag === 'INDI')
      .map((record) => {
        const id = record.id ?? '';
        const partnerFamilyIds = links.partnerFamilyIds.get(id) ?? [];
        const basis = [
          shared,
          ...(links.parentFamilyIds.get(id) ?? []),
          ...(links.disprovedFamilyIds.get(id) ?? []),
          ...partnerFamilyIds.map((family) => families.get(family)),
        ];
        return readOnce(personReadings, record, basis, () => readPerson(record, index, links));
      })
      .map((person) => [person.id, person]),
  );
  return { people, families };
};

export const peopleWithIds = (
  tree: FamilyTree,
  ids: readonly (string | undefined)[],
): readonly Person[] => ids.map((id) => tree.people.get(id ?? '')).filter(isDefined);

export const parentsIn = (tree: FamilyTree, { fatherId, motherId }: Family): readonly Person[] =>
  peopleWithIds(tree, [fatherId, motherId]);

export const parentsOf = (
  tree: FamilyTree,
  person: Person,
): { readonly father: Person | undefined; readonly mother: Person | undefined } => {
  const family = tree.families.get(person.parentFamilyIds[0]);
  return {
    father: tree.people.get(family?.fatherId ?? ''),
    mother: tree.people.get(family?.motherId ?? ''),
  };
};

// Someone can belong to several families, such as one by birth and one that adopted them.
export const parentFamiliesOf = (tree: FamilyTree, person: Person): readonly Family[] => {
  const families = person.parentFamilyIds
    .flatMap((id) => tree.families.get(id) ?? [])
    .filter((family) => parentsIn(tree, family).length > 0);
  return families.filter(
    ({ fatherId, motherId }, index) =>
      index ===
      families.findIndex((other) => other.fatherId === fatherId && other.motherId === motherId),
  );
};

// The parents that are shown are those of the first family, so the chosen one is put first.
export const withChosenParents = (
  tree: FamilyTree,
  chosenFamilyIds: ReadonlyMap<string, string>,
): FamilyTree => {
  const changed = [...chosenFamilyIds].flatMap(([personId, familyId]): readonly Person[] => {
    const person = tree.people.get(personId);
    const position = person?.parentFamilyIds.indexOf(familyId) ?? -1;
    if (!person || position < 1) return [];
    const ids = person.parentFamilyIds;
    return [{ ...person, parentFamilyIds: [...ids.slice(position), ...ids.slice(0, position)] }];
  });
  if (changed.length === 0) return tree;
  const people = new Map(tree.people);
  for (const person of changed) people.set(person.id, person);
  return { ...tree, people };
};

export const parentKindsOf = (person: Person, familyId = person.parentFamilyIds[0]): ParentKinds =>
  person.parentKinds.get(familyId) ?? bothByBirth;

export const parentLinkOf = (person: Person, familyId = person.parentFamilyIds[0]): ParentLink =>
  person.parentLinks.get(familyId) ?? withoutDoubt;

export const hasUncertainParents = (person: Person, familyId?: string): boolean =>
  parentLinkOf(person, familyId).doubt === 'uncertain';

// One of several ideas about who the parents were, and not the one the tree goes by.
export const isOnlyPossibleChild = (person: Person, familyId: string): boolean =>
  person.parentFamilyIds[0] !== familyId && hasUncertainParents(person, familyId);

export const tellUncertainParents = (child: Person, name: string, parents: string): string =>
  translate(child.isDeceased ? 'familyTree.uncertainWasChildOf' : 'familyTree.uncertainIsChildOf', {
    name,
    parents,
  });

export const kindOfParent = (person: Person, family: Family, parentId: string): ParentKind =>
  parentKindsOf(person, family.id)[family.fatherId === parentId ? 'father' : 'mother'];

export const describeParent = ({ sex }: Person, kind: ParentKind): string =>
  translate(parentRoles[kind][sex]);

export const describeUpbringing = (
  name: string,
  parents: string,
  kind: Exclude<ParentKind, 'birth'>,
): string => translate(upbringings[kind], { name, parents });

export const describeAssociate = ({ sex }: Person, { role, text }: Associate): string =>
  role ? translate(associateLabels[role][sex]) : text;

export const describeAssociateBack = ({ role, text }: Associate): string =>
  role
    ? translate(associateLabelsBack[role])
    : text && translate('familyTree.wasRoleFor', { role: text });

export const associatedWith = (
  tree: FamilyTree,
  { id }: Person,
): readonly { readonly person: Person; readonly associate: Associate }[] =>
  [...tree.people.values()].flatMap((person) =>
    person.associates
      .filter(({ personId }) => personId === id)
      .map((associate) => ({ person, associate })),
  );

export const partnersOf = (tree: FamilyTree, person: Person): readonly Person[] =>
  peopleWithIds(
    tree,
    person.partnerFamilyIds.map((id) => {
      const family = tree.families.get(id);
      return family && partnerIdIn(family, person.id);
    }),
  );

const birthOrder = (person: Person): number =>
  person.birth?.date?.sortValue ?? Number.POSITIVE_INFINITY;

export const sortByBirth = (people: readonly Person[]): readonly Person[] =>
  [...people].sort((a, b) => (birthOrder(a) === birthOrder(b) ? 0 : birthOrder(a) - birthOrder(b)));

// What is left when somebody turned out not to be the parent of their only known child.
export const holdsOnlyDisproved = (family: Family): boolean =>
  family.disprovedChildIds.length > 0 &&
  family.childIds.length === 0 &&
  family.events.length === 0 &&
  !(family.fatherId && family.motherId);

export const partnershipsOf = (tree: FamilyTree, person: Person): readonly Partnership[] =>
  person.partnerFamilyIds
    .map((id) => tree.families.get(id))
    .filter(isDefined)
    .filter((family) => !holdsOnlyDisproved(family))
    .map((family) => ({
      family,
      partner: tree.people.get(partnerIdIn(family, person.id) ?? ''),
      children: sortByBirth(peopleWithIds(tree, family.childIds)),
    }));

const birthParentIds = (tree: FamilyTree, person: Person): readonly string[] =>
  person.parentFamilyIds.flatMap((id) => {
    const family = tree.families.get(id);
    return family
      ? parentsIn(tree, family)
          .filter((parent) => kindOfParent(person, family, parent.id) === 'birth')
          .map((parent) => parent.id)
      : [];
  });

export const countSharedParents = (tree: FamilyTree, one: Person, other: Person): number => {
  const known = birthParentIds(tree, other);
  return new Set(birthParentIds(tree, one).filter((id) => known.includes(id))).size;
};

// Half-siblings, and the children somebody grew up with because a parent married again.
export const otherSiblingsOf = (tree: FamilyTree, person: Person): readonly Person[] => {
  const [firstFamily, ...otherFamilies] = person.parentFamilyIds
    .filter((id) => !isOnlyPossibleChild(person, id))
    .flatMap((id) => tree.families.get(id) ?? []);
  if (!firstFamily) return [];
  const familiesOfParents = [firstFamily, ...otherFamilies]
    .flatMap((family) => parentsIn(tree, family))
    .flatMap(({ partnerFamilyIds }) => partnerFamilyIds)
    .flatMap((id) => tree.families.get(id) ?? []);
  const known = new Set([person.id, ...firstFamily.childIds]);
  const ids = [...otherFamilies, ...familiesOfParents].flatMap(({ id: familyId, childIds }) =>
    peopleWithIds(tree, childIds).flatMap((child) =>
      isOnlyPossibleChild(child, familyId) ? [] : [child.id],
    ),
  );
  return sortByBirth(
    peopleWithIds(
      tree,
      [...new Set(ids)].filter((id) => !known.has(id)),
    ),
  );
};

export const siblingsOf = (tree: FamilyTree, person: Person): readonly Person[] => {
  const [familyId] = person.parentFamilyIds;
  const children = peopleWithIds(tree, tree.families.get(familyId)?.childIds ?? []);
  return sortByBirth(
    children.filter((child) => child.id !== person.id && !isOnlyPossibleChild(child, familyId)),
  );
};
