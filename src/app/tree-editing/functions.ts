import { changeDateTags } from '../change-dates/constants';
import { monthCodes } from '../dates/constants';
import { interpretDate, parseDate } from '../dates/functions';
import { deathTags, doubtWords } from '../family-tree/constants';
import { readDoubt, titleOfReference } from '../family-tree/functions';
import { FamilyTree, ParentKinds, ParentLink, Person } from '../family-tree/models';
import { AssociateRole, Sex } from '../family-tree/types';
import {
  childWithTag,
  childrenWithTag,
  createRecord,
  dateOf,
  pointerTo,
  readPlace,
  referencedId,
  toPlainText,
  usesVersion7,
  valueOf,
} from '../gedcom/functions';
import { voidPointer } from '../gedcom-versions/constants';
import { phraseTag } from '../gedcom-versions/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { ancestorsOf } from '../kinship/functions';
import { translate } from '../language/functions';
import { searchedTag } from '../searches/constants';
import {
  associateRoles,
  dismissedTag,
  emptyPerson,
  idPrefixes,
  parentKindWords,
  pedigreeWords,
} from './constants';
import {
  ChildLink,
  ReferenceDraft,
  EventDraft,
  PersonDraft,
  RelativeLink,
  SearchDraft,
} from './models';
import { Relation } from './types';

const programName = 'ANER';
const isEmpty = ({ children }: GedcomRecord): boolean =>
  children.every(({ tag }) => changeDateTags.includes(tag));

const noteTags = ['NOTE', 'SNOTE'];
const sexCodes: Readonly<Record<Sex, string>> = { male: 'M', female: 'F', unknown: 'U' };
export const withChildren = (record: GedcomRecord, children: GedcomRecords): GedcomRecord => ({
  ...record,
  children,
});

export const addChild = (record: GedcomRecord, child: GedcomRecord): GedcomRecord =>
  withChildren(record, [...record.children, child]);

export const replaceChildAt = (
  record: GedcomRecord,
  index: number,
  child: GedcomRecord | undefined,
): GedcomRecord =>
  withChildren(
    record,
    record.children.flatMap((current, position) => {
      if (position !== index) return [current];
      return child ? [child] : [];
    }),
  );

export const findAt = (
  record: GedcomRecord | undefined,
  [index, ...rest]: readonly number[],
): GedcomRecord | undefined =>
  index === undefined ? record : findAt(record?.children[index], rest);

export const changeAt = (
  record: GedcomRecord,
  [index, ...rest]: readonly number[],
  change: (record: GedcomRecord) => GedcomRecord,
): GedcomRecord => {
  if (index === undefined) return change(record);
  const child = record.children[index];
  return child ? replaceChildAt(record, index, changeAt(child, rest, change)) : record;
};

export const setChildValue = (record: GedcomRecord, tag: string, value: string): GedcomRecord => {
  const index = record.children.findIndex((child) => child.tag === tag);
  if (index < 0) return value ? addChild(record, createRecord(tag, value)) : record;
  const current = record.children[index];
  const isLeftEmpty = !value && current.children.length === 0;
  return replaceChildAt(record, index, isLeftEmpty ? undefined : { ...current, value });
};

export const changeRecord = (
  records: GedcomRecords,
  id: string,
  change: (record: GedcomRecord) => GedcomRecord,
): GedcomRecords => records.map((record) => (record.id === id ? change(record) : record));

export const addRecord = (records: GedcomRecords, record: GedcomRecord): GedcomRecords => {
  const end = records.findLastIndex(({ tag }) => tag !== 'TRLR') + 1;
  return [...records.slice(0, end), record, ...records.slice(end)];
};

const highestNumber = (records: GedcomRecords, prefix: string): number =>
  records.reduce((top, { id }) => {
    const number = id?.startsWith(prefix) ? Number(id.slice(prefix.length)) : Number.NaN;
    return Number.isInteger(number) ? Math.max(top, number) : top;
  }, 0);

export const nextId = (records: GedcomRecords, prefix: string): string =>
  `${prefix}${highestNumber(records, prefix) + 1}`;

export const createIds = (records: GedcomRecords): ((tag: string) => string) => {
  const latest = new Map<string, number>();
  return (tag) => {
    const prefix = idPrefixes[tag] ?? 'X';
    const number = (latest.get(prefix) ?? highestNumber(records, prefix)) + 1;
    latest.set(prefix, number);
    return `${prefix}${number}`;
  };
};

export const findRecord = (records: GedcomRecords, id: string): GedcomRecord | undefined =>
  records.find((record) => record.id === id);

// GEDCOM 7 lets a record go without an id when nothing in the file points to it.
export const giveMissingIds = (records: GedcomRecords): GedcomRecords => {
  const createId = createIds(records);
  return records.map((record) =>
    record.id || !idPrefixes[record.tag] ? record : { ...record, id: createId(record.tag) },
  );
};

const changeHead = (
  records: GedcomRecords,
  change: (head: GedcomRecord) => GedcomRecord,
): GedcomRecords => {
  const head = records.find(({ tag }) => tag === 'HEAD');
  return head
    ? records.map((record) => (record === head ? change(head) : record))
    : [change(createRecord('HEAD')), ...records];
};

const describeStoredDate = (value: string): string => parseDate(value)?.text ?? '';

const setDate = (event: GedcomRecord, typed: string): GedcomRecord => {
  if (typed.trim() === describeStoredDate(dateOf(event))) return event;
  const withoutPhrase = event.children.map((child) =>
    child.tag === 'DATE' ? removeChildren(child, 'PHRASE') : child,
  );
  return setChildValue(withChildren(event, withoutPhrase), 'DATE', interpretDate(typed).value);
};

const setPlace = (event: GedcomRecord, typed: string): GedcomRecord =>
  typed.trim() === readPlace(event) ? event : setChildValue(event, 'PLAC', typed.trim());

export const splitName = (value: string) => {
  const [, given = '', surname = '', suffix = ''] =
    /^([^/]*)(?:\/([^/]*)\/?)?(.*)$/s.exec(value) ?? [];
  return { given: given.trim(), surname: surname.trim(), suffix: suffix.trim() };
};

export const readPersonDraft = (record: GedcomRecord): PersonDraft => {
  const name = childWithTag(record, 'NAME');
  const { given, surname } = splitName(name?.value ?? '');
  const [birth, death] = ['BIRT', 'DEAT'].map((tag) => childWithTag(record, tag));
  const sex = (Object.keys(sexCodes) as Sex[]).find(
    (candidate) => sexCodes[candidate] === valueOf(record, 'SEX'),
  );
  return {
    givenName: given,
    surname: surname || valueOf(name, 'SURN'),
    sex: sex ?? 'unknown',
    birthDate: describeStoredDate(dateOf(birth)),
    birthPlace: readPlace(birth),
    isDeceased: deathTags.some((tag) => childWithTag(record, tag)),
    deathDate: describeStoredDate(dateOf(death)),
    deathPlace: readPlace(death),
  };
};

export const changeName = (
  current: GedcomRecord,
  givenName: string,
  surname: string,
): GedcomRecord => {
  const value = [givenName, surname && `/${surname}/`, splitName(current.value).suffix]
    .filter(Boolean)
    .join(' ');
  return setChildValue(setChildValue({ ...current, value }, 'GIVN', givenName), 'SURN', surname);
};

const writeName = (record: GedcomRecord, givenName: string, surname: string): GedcomRecord => {
  const index = record.children.findIndex(({ tag }) => tag === 'NAME');
  const current = record.children[index] ?? createRecord('NAME');
  const name = changeName(current, givenName, surname);
  if (index >= 0) return replaceChildAt(record, index, name);
  return withChildren(record, [name, ...record.children]);
};

const writeVitalEvent = (
  record: GedcomRecord,
  tag: string,
  { date, place, hasHappened }: { date: string; place: string; hasHappened: boolean },
): GedcomRecord => {
  const index = record.children.findIndex((child) => child.tag === tag);
  const current = record.children[index];
  const event = setPlace(setDate(current ?? createRecord(tag), date), place.trim());
  const isBlank = isEmpty(event);
  const written = { ...event, value: isBlank && hasHappened ? 'Y' : '' };
  if (!current) return isBlank && !hasHappened ? record : addChild(record, written);
  return replaceChildAt(record, index, isBlank && !hasHappened ? undefined : written);
};

const removeChildren = (record: GedcomRecord, tag: string): GedcomRecord =>
  withChildren(
    record,
    record.children.filter((child) => child.tag !== tag),
  );

const applyPersonDraft = (record: GedcomRecord, draft: PersonDraft): GedcomRecord => {
  const before = readPersonDraft(record);
  const has = (...keys: (keyof PersonDraft)[]) => keys.some((key) => before[key] !== draft[key]);
  const steps: readonly [boolean, (current: GedcomRecord) => GedcomRecord][] = [
    [
      has('givenName', 'surname'),
      (current) => writeName(current, draft.givenName.trim(), draft.surname.trim()),
    ],
    [has('sex'), (current) => setChildValue(current, 'SEX', sexCodes[draft.sex])],
    [
      has('birthDate', 'birthPlace'),
      (current) =>
        writeVitalEvent(current, 'BIRT', {
          date: draft.birthDate,
          place: draft.birthPlace,
          hasHappened: false,
        }),
    ],
    [
      has('isDeceased', 'deathDate', 'deathPlace') && draft.isDeceased,
      (current) =>
        writeVitalEvent(current, 'DEAT', {
          date: draft.deathDate,
          place: draft.deathPlace,
          hasHappened: true,
        }),
    ],
    [has('isDeceased') && !draft.isDeceased, (current) => removeChildren(current, 'DEAT')],
  ];
  return steps.reduce(
    (current, [isNeeded, apply]) => (isNeeded ? apply(current) : current),
    record,
  );
};

export const updatePerson = (
  records: GedcomRecords,
  id: string,
  draft: PersonDraft,
): GedcomRecords => changeRecord(records, id, (record) => applyPersonDraft(record, draft));

const parentSlots: Readonly<Partial<Record<Relation, string>>> = { father: 'HUSB', mother: 'WIFE' };

const linkChild = (records: GedcomRecords, familyId: string, childId: string): GedcomRecords =>
  changeRecord(
    changeRecord(records, familyId, (family) =>
      addChild(family, createRecord('CHIL', pointerTo(childId))),
    ),
    childId,
    (child) => addChild(child, createRecord('FAMC', pointerTo(familyId))),
  );

const linkPartner = (
  records: GedcomRecords,
  familyId: string,
  partnerId: string,
  slot: string,
): GedcomRecords =>
  changeRecord(
    changeRecord(records, familyId, (family) =>
      withChildren(family, [createRecord(slot, pointerTo(partnerId)), ...family.children]),
    ),
    partnerId,
    (partner) => addChild(partner, createRecord('FAMS', pointerTo(familyId))),
  );

const addFamily = (
  records: GedcomRecords,
): { readonly records: GedcomRecords; readonly familyId: string } => {
  const familyId = nextId(records, 'F');
  return { records: addRecord(records, createRecord('FAM', '', [], familyId)), familyId };
};

const familyOfChild = (records: GedcomRecords, childId: string): string | undefined => {
  const child = findRecord(records, childId);
  const disprovedIds = (child ? childrenWithTag(child, 'FAMC') : [])
    .filter((link) => readDoubt(link) === 'disproved')
    .map(({ value }) => referencedId(value));
  return records.find(
    (record) =>
      record.tag === 'FAM' &&
      !disprovedIds.includes(record.id ?? '') &&
      childrenWithTag(record, 'CHIL').some(({ value }) => referencedId(value) === childId),
  )?.id;
};

const ensureParentFamily = (
  records: GedcomRecords,
  childId: string,
  knownFamilyId: string | undefined,
): { readonly records: GedcomRecords; readonly familyId: string } => {
  const familyId = knownFamilyId ?? familyOfChild(records, childId);
  if (familyId) return { records, familyId };
  const added = addFamily(records);
  return { records: linkChild(added.records, added.familyId, childId), familyId: added.familyId };
};

const slotOf = (record: GedcomRecord | undefined): string =>
  valueOf(record, 'SEX') === 'F' ? 'WIFE' : 'HUSB';

const otherSlot = (slot: string): string => (slot === 'HUSB' ? 'WIFE' : 'HUSB');

const freeSlotIn = (family: GedcomRecord | undefined): string =>
  childWithTag(family, 'HUSB') ? 'WIFE' : 'HUSB';

const ensurePartnerFamily = (
  records: GedcomRecords,
  personId: string,
  familyId: string | undefined,
): { readonly records: GedcomRecords; readonly familyId: string } => {
  if (familyId) return { records, familyId };
  const added = addFamily(records);
  const slot = slotOf(findRecord(records, personId));
  return {
    records: linkPartner(added.records, added.familyId, personId, slot),
    familyId: added.familyId,
  };
};

const linkAssociate = (
  records: GedcomRecords,
  personId: string,
  associateId: string,
  role: AssociateRole,
): GedcomRecords => {
  const kind = createRecord('RELA', associateRoles[role]);
  return changeRecord(records, personId, (person) =>
    addChild(person, createRecord('ASSO', pointerTo(associateId), [kind])),
  );
};

export const linkRelative = (
  records: GedcomRecords,
  { personId, relation, familyId, role = 'godparent' }: RelativeLink,
  relativeId: string,
): GedcomRecords => {
  if (relation === 'associate') return linkAssociate(records, personId, relativeId, role);
  const slot = parentSlots[relation];
  if (slot) {
    const family = ensureParentFamily(records, personId, familyId);
    return linkPartner(family.records, family.familyId, relativeId, slot);
  }
  if (relation === 'sibling') {
    const family = ensureParentFamily(records, personId, familyId);
    return linkChild(family.records, family.familyId, relativeId);
  }
  const family = ensurePartnerFamily(records, personId, familyId);
  if (relation === 'child') return linkChild(family.records, family.familyId, relativeId);
  const partnerSlot = familyId
    ? freeSlotIn(findRecord(family.records, family.familyId))
    : otherSlot(slotOf(findRecord(records, personId)));
  return linkPartner(family.records, family.familyId, relativeId, partnerSlot);
};

export const newPersonId = (records: GedcomRecords): string => nextId(records, 'I');

const addPerson = (records: GedcomRecords, id: string, draft: PersonDraft): GedcomRecords =>
  addRecord(records, applyPersonDraft(createRecord('INDI', '', [], id), draft));

export const addRelative = (
  records: GedcomRecords,
  link: RelativeLink,
  draft: PersonDraft,
): GedcomRecords => {
  const id = newPersonId(records);
  return linkRelative(addPerson(records, id, draft), link, id);
};

const pointsTo = ({ value }: GedcomRecord, id: string): boolean => value === pointerTo(id);

const removePointers = (record: GedcomRecord, id: string): GedcomRecord =>
  record.children.some((child) => pointsTo(child, id))
    ? withChildren(
        record,
        record.children.filter((child) => !pointsTo(child, id)),
      )
    : record;

const familyMemberTags = ['HUSB', 'WIFE', 'CHIL'];

const isLoneFamily = (record: GedcomRecord): boolean =>
  record.tag === 'FAM' &&
  record.children.filter(({ tag }) => familyMemberTags.includes(tag)).length < 2;

const removeLoneFamilies = (
  records: GedcomRecords,
  touchedFamilyIds: readonly string[],
): GedcomRecords => {
  const lone = records.filter(
    (record) => record.id && touchedFamilyIds.includes(record.id) && isLoneFamily(record),
  );
  return lone.reduce<GedcomRecords>(
    (current, { id = '' }) =>
      current.filter((record) => record.id !== id).map((record) => removePointers(record, id)),
    records,
  );
};

export const removePerson = (records: GedcomRecords, id: string): GedcomRecords => {
  const familyIds = records.flatMap((record) =>
    record.tag === 'FAM' && record.id && record.children.some((child) => pointsTo(child, id))
      ? [record.id]
      : [],
  );
  const remaining = records
    .filter((record) => record.id !== id)
    .map((record) => removePointers(record, id));
  return removeLoneFamilies(remaining, familyIds);
};

const changeLinks = (
  record: GedcomRecord,
  tag: 'CHIL' | 'FAMC',
  id: string,
  change: (link: GedcomRecord) => GedcomRecord,
): GedcomRecord => ({
  ...record,
  children: record.children.map((child) =>
    child.tag === tag && referencedId(child.value) === id ? change(child) : child,
  ),
});

// Programs disagree on where this belongs: some read it for each parent, others only for both.
export const setParentKinds = (
  records: GedcomRecords,
  { familyId, childId }: ChildLink,
  { father, mother }: Partial<ParentKinds>,
): GedcomRecords => {
  const kinds = [father, mother].filter((kind) => kind !== undefined);
  const word = kinds.every((kind) => kind === kinds[0]) ? pedigreeWords[kinds[0]] : '';
  const withFamily = changeRecord(records, familyId, (family) =>
    changeLinks(family, 'CHIL', childId, (link) =>
      setChildValue(
        setChildValue(link, '_FREL', father ? parentKindWords[father] : ''),
        '_MREL',
        mother ? parentKindWords[mother] : '',
      ),
    ),
  );
  return changeRecord(withFamily, childId, (child) =>
    changeLinks(child, 'FAMC', familyId, (link) => setChildValue(link, 'PEDI', word)),
  );
};

export const withoutTags = (record: GedcomRecord, tags: readonly string[]): GedcomRecord =>
  withChildren(
    record,
    record.children.filter(({ tag }) => !tags.includes(tag)),
  );

const ensureLink = (record: GedcomRecord, tag: 'CHIL' | 'FAMC', id: string): GedcomRecord =>
  childrenWithTag(record, tag).some(({ value }) => referencedId(value) === id)
    ? record
    : addChild(record, createRecord(tag, pointerTo(id)));

const setDoubt = (link: GedcomRecord, doubt: ParentLink['doubt']): GedcomRecord =>
  doubt ? setChildValue(link, 'STAT', doubtWords[doubt]) : withoutTags(link, ['STAT']);

// The reason can also be told in words under the status, so those go when it is written anew.
const setLinkNote = (link: GedcomRecord, note: string): GedcomRecord => {
  const children = link.children
    .filter(({ tag }) => !noteTags.includes(tag))
    .map((child) => (child.tag === 'STAT' ? withoutTags(child, [phraseTag]) : child));
  return withChildren(link, [
    ...children,
    ...(note.trim() ? [createRecord('NOTE', note.trim())] : []),
  ]);
};

export const setParentLink = (
  records: GedcomRecords,
  { familyId, childId }: ChildLink,
  changes: Partial<ParentLink>,
): GedcomRecords => {
  const isDisproved = changes.doubt === 'disproved';
  const withFamily = changeRecord(records, familyId, (family) =>
    'doubt' in changes && !isDisproved ? ensureLink(family, 'CHIL', childId) : family,
  );
  return changeRecord(withFamily, childId, (child) =>
    changeLinks(ensureLink(child, 'FAMC', familyId), 'FAMC', familyId, (link) => {
      const judged = 'doubt' in changes ? setDoubt(link, changes.doubt) : link;
      return changes.note === undefined ? judged : setLinkNote(judged, changes.note);
    }),
  );
};

export const unlinkRelative = (
  records: GedcomRecords,
  familyId: string,
  personId: string,
): GedcomRecords =>
  removeLoneFamilies(
    changeRecord(
      changeRecord(records, familyId, (family) => removePointers(family, personId)),
      personId,
      (person) => removePointers(person, familyId),
    ),
    [familyId],
  );

const readNoteText = (records: GedcomRecords, note: GedcomRecord): string =>
  toPlainText(findRecord(records, referencedId(note.value))?.value ?? note.value);

const setNoteAt = (
  records: GedcomRecords,
  owner: GedcomRecord,
  index: number,
  text: string,
): GedcomRecord => {
  const current = owner.children[index];
  const next = text.trim();
  if (!current) return next ? addChild(owner, createRecord('NOTE', next)) : owner;
  if (next === readNoteText(records, current)) return owner;
  return replaceChildAt(owner, index, next ? { ...current, tag: 'NOTE', value: next } : undefined);
};

export const saveNote = (
  records: GedcomRecords,
  ownerId: string,
  index: number,
  text: string,
): GedcomRecords =>
  changeRecord(records, ownerId, (owner) => setNoteAt(records, owner, index, text));

export const saveSearch = (
  records: GedcomRecords,
  personId: string,
  index: number,
  { place, result, date }: SearchDraft,
): GedcomRecords =>
  changeRecord(records, personId, (person) => {
    const current = person.children[index] ?? createRecord('NOTE');
    const stored = valueOf(current, searchedTag);
    const day = date.trim() === describeStoredDate(stored) ? stored : interpretDate(date).value;
    const search = {
      ...current,
      value: [place.trim(), result.trim() || translate('searchForm.foundNothing')].join('\n'),
      children: [
        ...current.children.filter(({ tag }) => tag !== searchedTag),
        createRecord(searchedTag, day),
      ],
    };
    return index < 0 ? addChild(person, search) : replaceChildAt(person, index, search);
  });

const sourceTitle = (records: GedcomRecords, reference: GedcomRecord): string =>
  titleOfReference(reference, findRecord(records, referencedId(reference.value)));

export const readEventDraft = (
  records: GedcomRecords,
  ownerId: string,
  index: number,
): EventDraft | undefined => {
  const event = findRecord(records, ownerId)?.children[index];
  if (!event) return undefined;
  const note = event.children.find(({ tag }) => noteTags.includes(tag));
  return {
    tag: event.tag,
    customLabel: valueOf(event, 'TYPE'),
    detail: event.value === 'Y' ? '' : toPlainText(event.value),
    date: describeStoredDate(dateOf(event)),
    place: readPlace(event),
    note: note ? readNoteText(records, note) : '',
    references: event.children.flatMap((child, position) =>
      child.tag === 'SOUR'
        ? [
            {
              index: position,
              title: sourceTitle(records, child),
              page: toPlainText(valueOf(child, 'PAGE')),
            },
          ]
        : [],
    ),
  };
};

const findSourceId = (records: GedcomRecords, title: string): string | undefined =>
  records.find(
    (record) =>
      record.tag === 'SOUR' &&
      toPlainText(valueOf(record, 'TITL')).toLowerCase() === title.toLowerCase(),
  )?.id;

const ensureSources = (
  records: GedcomRecords,
  references: readonly ReferenceDraft[],
): GedcomRecords =>
  references.reduce((current, { title }) => {
    const name = title.trim();
    if (!name || findSourceId(current, name)) return current;
    const source = createRecord('SOUR', '', [createRecord('TITL', name)], nextId(current, 'S'));
    return addRecord(current, source);
  }, records);

const isSameSource = (
  records: GedcomRecords,
  reference: GedcomRecord | undefined,
  { title }: ReferenceDraft,
): boolean => reference !== undefined && sourceTitle(records, reference) === title.trim();

// A source without a name keeps its link and reference when it is given one. What was kept as proof
// stays with the fact, whatever the source is called.
const pointReference = (
  records: GedcomRecords,
  draft: ReferenceDraft,
  current: GedcomRecord | undefined,
): GedcomRecord => {
  if (current && isSameSource(records, current, draft)) return current;
  const source = pointerTo(findSourceId(records, draft.title.trim()) ?? '');
  return current && ['', voidPointer].includes(current.value)
    ? { ...current, value: source }
    : createRecord('SOUR', source, current ? childrenWithTag(current, 'OBJE') : []);
};

const writeReference = (
  records: GedcomRecords,
  draft: ReferenceDraft,
  current: GedcomRecord | undefined,
): GedcomRecord | undefined => {
  const { title, page } = draft;
  if (!title.trim()) return undefined;
  const reference = pointReference(records, draft, current);
  return page.trim() === toPlainText(valueOf(reference, 'PAGE'))
    ? reference
    : setChildValue(reference, 'PAGE', page.trim());
};

const writeReferences = (
  records: GedcomRecords,
  event: GedcomRecord,
  drafts: readonly ReferenceDraft[],
): GedcomRecord => {
  const kept = event.children.flatMap((child, position) => {
    if (child.tag !== 'SOUR') return [child];
    const draft = drafts.find(({ index }) => index === position);
    return (draft && writeReference(records, draft, child)) ?? [];
  });
  const added = drafts
    .filter(({ index }) => index < 0)
    .flatMap((draft) => writeReference(records, draft, undefined) ?? []);
  return withChildren(event, [...kept, ...added]);
};

const writeEvent = (
  records: GedcomRecords,
  current: GedcomRecord | undefined,
  draft: EventDraft,
): GedcomRecord => {
  const base = current ?? createRecord(draft.tag);
  const cited = writeReferences(records, base, draft.references);
  const noteIndex = cited.children.findIndex(({ tag }) => noteTags.includes(tag));
  const noted = setNoteAt(records, cited, noteIndex, draft.note);
  const dated = setPlace(setDate(noted, draft.date), draft.place);
  const label = draft.customLabel.trim();
  const typed = label === valueOf(dated, 'TYPE') ? dated : setChildValue(dated, 'TYPE', label);
  const detail = draft.detail.trim();
  const isDetailKept = toPlainText(base.value === 'Y' ? '' : base.value) === detail;
  const value = isDetailKept ? base.value : detail;
  const isBlank = !value && isEmpty(typed);
  const isLeftBlank = isBlank && current !== undefined && isEmpty(current);
  return { ...typed, tag: draft.tag, value: isBlank && !isLeftBlank ? 'Y' : value };
};

export const saveEvent = (
  records: GedcomRecords,
  ownerId: string,
  index: number | undefined,
  draft: EventDraft,
): GedcomRecords => {
  const before = index === undefined ? undefined : findRecord(records, ownerId)?.children[index];
  const renamed = draft.references.filter(
    (reference) => !isSameSource(records, before?.children[reference.index], reference),
  );
  const prepared = ensureSources(records, renamed);
  return changeRecord(prepared, ownerId, (owner) => {
    const current = index === undefined ? undefined : owner.children[index];
    const event = writeEvent(prepared, current, draft);
    return index === undefined ? addChild(owner, event) : replaceChildAt(owner, index, event);
  });
};

export const removeChildAt = (
  records: GedcomRecords,
  ownerId: string,
  index: number,
): GedcomRecords =>
  changeRecord(records, ownerId, (owner) => replaceChildAt(owner, index, undefined));

export const dismissStep = (records: GedcomRecords, personId: string, step: string) =>
  changeRecord(records, personId, (person) => addChild(person, createRecord(dismissedTag, step)));

export const restoreSteps = (records: GedcomRecords): GedcomRecords =>
  records.map((record) =>
    childWithTag(record, dismissedTag) ? removeChildren(record, dismissedTag) : record,
  );

export const readStartPersonId = (records: GedcomRecords): string | undefined => {
  const id = referencedId(
    valueOf(
      records.find(({ tag }) => tag === 'HEAD'),
      '_ROOT',
    ),
  );
  return id || undefined;
};

export const setStartPerson = (records: GedcomRecords, id: string): GedcomRecords =>
  changeHead(records, (head) => setChildValue(head, '_ROOT', pointerTo(id)));

export const keepStartPerson = (records: GedcomRecords, previous: GedcomRecords): GedcomRecords => {
  const id = readStartPersonId(previous);
  const isStillThere = records.some((record) => record.tag === 'INDI' && record.id === id);
  return id && isStillThere ? setStartPerson(records, id) : records;
};

export const formatDay = (date: Date): string =>
  `${date.getDate()} ${monthCodes[date.getMonth()]} ${date.getFullYear()}`;

export const stampHeader = (records: GedcomRecords, now: Date): GedcomRecords =>
  changeHead(records, (head) => {
    const isModern = usesVersion7([head]);
    const date = createRecord('DATE', formatDay(now));
    const index = head.children.findIndex(({ tag }) => tag === 'DATE');
    const stamped = index < 0 ? addChild(head, date) : replaceChildAt(head, index, date);
    return isModern ? stamped : setChildValue(stamped, 'CHAR', 'UTF-8');
  });

const submitterId = 'SUBM1';

export const createHead = (now: Date, version?: GedcomRecord): GedcomRecord =>
  createRecord('HEAD', '', [
    createRecord('SOUR', programName, [createRecord('NAME', 'Aner')]),
    createRecord('DATE', formatDay(now)),
    createRecord('SUBM', pointerTo(submitterId)),
    version ??
      createRecord('GEDC', '', [
        createRecord('VERS', '5.5.1'),
        createRecord('FORM', 'LINEAGE-LINKED'),
      ]),
    ...(version && valueOf(version, 'VERS').startsWith('7') ? [] : [createRecord('CHAR', 'UTF-8')]),
  ]);

export const createSubmitter = (): GedcomRecord =>
  createRecord('SUBM', '', [createRecord('NAME', 'Aner')], submitterId);

export const createTree = (person: Partial<PersonDraft>, now: Date): GedcomRecords => {
  const blank: GedcomRecords = [createHead(now), createSubmitter(), createRecord('TRLR')];
  const id = newPersonId(blank);
  return setStartPerson(addPerson(blank, id, { ...emptyPerson, ...person }), id);
};

const childIdsOf = (tree: FamilyTree, id: string): readonly string[] =>
  (tree.people.get(id)?.partnerFamilyIds ?? []).flatMap(
    (familyId) => tree.families.get(familyId)?.childIds ?? [],
  );

export const descendantIds = (tree: FamilyTree, person: Person): ReadonlySet<string> => {
  const found = new Set([person.id]);
  for (const id of found) childIdsOf(tree, id).forEach((childId) => found.add(childId));
  return found;
};

const relativesWithin = (tree: FamilyTree, person: Person): ReadonlySet<string> => {
  const families = [
    ...person.parentFamilyIds,
    ...person.disprovedFamilyIds,
    ...person.partnerFamilyIds,
  ];
  return new Set(
    families.flatMap((id) => {
      const family = tree.families.get(id);
      return family
        ? [
            family.fatherId,
            family.motherId,
            ...family.childIds,
            ...family.disprovedChildIds,
          ].filter((member) => member !== undefined)
        : [];
    }),
  );
};

// Someone who already has parents cannot be added as a child, and nobody can become
// their own ancestor.
export const canBeRelative = (
  tree: FamilyTree,
  person: Person,
  relation: Relation,
): ((candidate: Person) => boolean) => {
  if (relation === 'associate') {
    const known = new Set([person.id, ...person.associates.map(({ personId }) => personId)]);
    return ({ id }) => !known.has(id);
  }
  const close = relativesWithin(tree, person);
  const isStranger = ({ id }: Person) => id !== person.id && !close.has(id);
  if (relation === 'partner') return isStranger;
  if (relation === 'father' || relation === 'mother') {
    const descendants = descendantIds(tree, person);
    return (candidate) => isStranger(candidate) && !descendants.has(candidate.id);
  }
  const ancestors = new Set(ancestorsOf(tree, person).map((ancestor) => ancestor.person.id));
  return (candidate) =>
    isStranger(candidate) && candidate.parentFamilyIds.length === 0 && !ancestors.has(candidate.id);
};
