import { AgentProblem } from '../agent-answers/agent-problem';
import { eventTypes } from '../agent-answers/constants';
import {
  checkWasReadInFull,
  findEntry,
  findEvent,
  findFile,
  findPerson,
  findSteps,
  isFileId,
} from '../agent-answers/functions';
import { Entry, OpenTree } from '../agent-answers/models';
import { interpretDate } from '../dates/functions';
import { eventLabels, nameKindLabels } from '../family-tree/constants';
import { isOnPage } from '../copy-highlights/functions';
import { Highlight } from '../copy-highlights/types';
import { parentsIn, parentsOf, partnersOf, partnershipsOf } from '../family-tree/functions';
import { Person, Reference } from '../family-tree/models';
import { AssociateRole, Doubt, NameKind, ParentKind } from '../family-tree/types';
import { translate } from '../language/functions';
import { readNameDraft, saveName } from '../name-editing/functions';
import { NameDraft } from '../name-editing/models';
import { nameOfStep } from '../next-steps/functions';
import { listMergeCandidates, mergePeople } from '../person-merging/functions';
import { familiesWithoutPartner, namesOfChildren } from '../relative-form/functions';
import { listRelatives } from '../relatives/functions';
import { Relative } from '../relatives/models';
import { describeDay } from '../searches/functions';
import { captionPhoto, preferPhoto, removePhoto } from '../photo-editing/functions';
import { baseNameOf, canBeViewed, isPicture } from '../photos/functions';
import { highlightCopy, removeCopy, takeKnownCopies } from '../source-copies/functions';
import {
  findTwins,
  joinRepeatedSources,
  readSourceDraft,
  removeUnusedSources,
  saveSource,
} from '../source-editing/functions';
import { SourceDraft } from '../source-editing/models';
import { findUnusedSources } from '../sources/functions';
import {
  coupleEventTags,
  customEventTag,
  emptyEvent,
  emptyPerson,
  newReferenceIndex,
  newNoteIndex,
  newSearchIndex,
} from '../tree-editing/constants';
import {
  addRelative,
  canBeRelative,
  dismissStep,
  findRecord,
  linkRelative,
  newPersonId,
  readEventDraft,
  readPersonDraft,
  removeChildAt,
  removePerson,
  restoreSteps,
  saveEvent,
  saveNote,
  saveSearch,
  setParentKinds,
  setParentLink,
  setStartPerson,
  updatePerson,
} from '../tree-editing/functions';
import {
  EventDraft,
  PersonDraft,
  ReferenceDraft,
  RelativeLink,
  SearchDraft,
} from '../tree-editing/models';
import { RecordChange, Relation } from '../tree-editing/types';
import {
  CitedSource,
  Connection,
  EventFacts,
  FileFacts,
  HighlightFacts,
  LinkName,
  NameFacts,
  ParentJudgement,
  PersonFacts,
  PlannedChange,
  SearchFacts,
} from './models';

const onceOnlyTypes: readonly EventFacts['type'][] = ['birth', 'death'];

const checkDate = (date: string | undefined): void => {
  if (interpretDate(date ?? '').isUnderstood) return;
  throw new AgentProblem(
    `The date "${date}" was not understood. Write it like "14 May 1892", "May 1892", "1892", "about 1892", "before 1892" or "between 1890 and 1895".`,
  );
};

const joinFacts = (draft: PersonDraft, facts: PersonFacts): PersonDraft => {
  checkDate(facts.birthDate);
  checkDate(facts.deathDate);
  const isDeceased =
    facts.isDeceased ?? (draft.isDeceased || Boolean(facts.deathDate || facts.deathPlace));
  return { ...draft, ...facts, isDeceased };
};

const isAssociate = (relation: LinkName): relation is AssociateRole =>
  ['godparent', 'witness', 'friend', 'neighbour'].includes(relation);

const relationOf = (relation: LinkName): Relation =>
  isAssociate(relation) ? 'associate' : relation;

const checkParentIsFree = (
  { tree }: OpenTree,
  person: Person,
  relation: 'father' | 'mother',
): void => {
  const parent = parentsOf(tree, person)[relation];
  if (!parent) return;
  throw new AgentProblem(
    `${person.name} already has a ${relation}: ${parent.name} (${parent.id}). Use updatePerson to correct that person, or disconnectPeople first if it is somebody else.`,
  );
};

const familyWithChildren = (
  { tree }: OpenTree,
  person: Person,
  otherParentId: string | undefined,
): string | undefined => {
  const partnerships = partnershipsOf(tree, person);
  if (otherParentId === 'unknown') return undefined;
  if (otherParentId) {
    const match = partnerships.find(({ partner }) => partner?.id === otherParentId);
    if (match) return match.family.id;
    throw new AgentProblem(
      `${otherParentId} is not a partner of ${person.name}. Connect them as partners first, or use "unknown".`,
    );
  }
  if (partnerships.length < 2) return partnerships[0]?.family.id;
  const names = partnerships.map(({ partner }) =>
    partner ? `${partner.name} (${partner.id})` : 'someone who is not known',
  );
  throw new AgentProblem(
    `${person.name} had children with, or was a partner of, ${names.join(', ')}. Say who the other parent is with otherParentId, or use "unknown".`,
  );
};

const familyOfPartner = (
  { tree }: OpenTree,
  person: Person,
  isParentOfChildren: boolean | undefined,
): string | undefined => {
  const [family] = familiesWithoutPartner(tree, person);
  if (!family || isParentOfChildren === false) return undefined;
  if (isParentOfChildren) return family.id;
  throw new AgentProblem(
    `The other parent of ${namesOfChildren(tree, family)} is not known. Say with isParentOfChildren if this partner is their parent.`,
  );
};

const describeLink = (open: OpenTree, connection: Connection): RelativeLink => {
  const { personId, relation, otherParentId, isParentOfChildren } = connection;
  const person = findPerson(open, personId);
  if (isAssociate(relation)) {
    return { personId, relation: 'associate', familyId: undefined, role: relation };
  }
  if (relation === 'father' || relation === 'mother') checkParentIsFree(open, person, relation);
  const families: Readonly<Record<Exclude<Relation, 'associate'>, () => string | undefined>> = {
    father: () => person.parentFamilyIds[0],
    mother: () => person.parentFamilyIds[0],
    sibling: () => person.parentFamilyIds[0],
    child: () => familyWithChildren(open, person, otherParentId),
    partner: () => familyOfPartner(open, person, isParentOfChildren),
  };
  return { personId, relation, familyId: families[relation]() };
};

const checkIsNew = (open: OpenTree, draft: PersonDraft): void => {
  const born = interpretDate(draft.birthDate).text;
  const same = [...open.tree.people.values()].find(
    ({ givenName, surname, birth }) =>
      givenName === draft.givenName.trim() &&
      surname === draft.surname.trim() &&
      (birth?.date?.text ?? '') === born,
  );
  if (!same) return;
  throw new AgentProblem(
    `${same.name} (${same.id}) is already in the tree, with the same name and birth. Use connectPeople if it is the same person. If it is somebody else, give a birthDate that tells them apart.`,
  );
};

export const planNewPerson = (
  open: OpenTree,
  connection: Connection,
  facts: PersonFacts,
): PlannedChange => {
  const { relation } = connection;
  const sex = { father: 'male', mother: 'female' } as const;
  const draft = joinFacts(
    {
      ...emptyPerson,
      sex: relation === 'father' || relation === 'mother' ? sex[relation] : 'unknown',
    },
    facts,
  );
  if (!draft.givenName.trim() && !draft.surname.trim()) {
    throw new AgentProblem('Give at least a givenName or a surname.');
  }
  checkIsNew(open, draft);
  const link = describeLink(open, connection);
  return {
    description: translate('relativeForm.added', {
      person: `${draft.givenName} ${draft.surname}`.trim(),
    }),
    change: (records) => addRelative(records, link, draft),
    personId: newPersonId(open.records),
  };
};

export const planConnection = (
  open: OpenTree,
  connection: Connection,
  otherPersonId: string,
): PlannedChange => {
  const person = findPerson(open, connection.personId);
  const other = findPerson(open, otherPersonId);
  const link = describeLink(open, connection);
  if (!canBeRelative(open.tree, person, relationOf(connection.relation))(other)) {
    throw new AgentProblem(
      `${other.name} cannot become the ${connection.relation} of ${person.name}. They are already connected, ${other.name} already has parents, or somebody would become their own ancestor.`,
    );
  }
  return {
    description: translate('relativeForm.isNowConnected', { relative: other.name }),
    change: (records) => linkRelative(records, link, other.id),
    personId: person.id,
  };
};

const doubtByAnswer: Readonly<Record<ParentJudgement['answer'], Doubt | undefined>> = {
  yes: undefined,
  uncertain: 'uncertain',
  no: 'disproved',
};

export const planParentJudgement = (
  open: OpenTree,
  personId: string,
  { answer, reason }: ParentJudgement,
): PlannedChange => {
  const person = findPerson(open, personId);
  const familyId = [...person.parentFamilyIds, ...person.disprovedFamilyIds].find((id) => {
    const family = open.tree.families.get(id);
    return family && parentsIn(open.tree, family).length > 0;
  });
  if (!familyId) throw new AgentProblem(`${person.name} has no parents in this tree.`);
  return {
    description: translate('parentDoubt.saved'),
    change: (records) =>
      setParentLink(
        records,
        { familyId, childId: personId },
        { doubt: doubtByAnswer[answer], ...(reason !== undefined && { note: reason }) },
      ),
    personId,
  };
};

export const planPersonFacts = (
  open: OpenTree,
  personId: string,
  facts: PersonFacts,
): PlannedChange => {
  const person = findPerson(open, personId);
  const record = findRecord(open.records, personId);
  const draft = joinFacts(record ? readPersonDraft(record) : emptyPerson, facts);
  return {
    description: translate('personForm.saved', { person: person.name }),
    change: (records) => updatePerson(records, personId, draft),
    personId,
  };
};

export const planRemoval = (open: OpenTree, personId: string): PlannedChange => {
  const { name } = findPerson(open, personId);
  if (open.tree.people.size === 1) {
    throw new AgentProblem(`${name} is the only person in the tree and cannot be removed.`);
  }
  return {
    description: translate('personForm.wasRemovedFromTree', { name }),
    change: (records) => removePerson(records, personId),
    personId,
  };
};

const ownerOfNewEvent = (open: OpenTree, person: Person, { type, partnerId }: EventFacts) => {
  const tag = eventTypes[type ?? 'other'];
  const isShared = coupleEventTags.includes(tag) && tag !== customEventTag;
  if (!isShared && !partnerId) return person.id;
  const family = partnershipsOf(open.tree, person).find(
    ({ partner }) => partner && partner.id === partnerId,
  )?.family;
  if (family) return family.id;
  const partners = partnersOf(open.tree, person).map(({ name, id }) => `${name} (${id})`);
  throw new AgentProblem(
    partners.length > 0
      ? `Say with partnerId who this was with: ${partners.join(', ')}.`
      : `${person.name} has no partner in this tree. Add one with addPerson or connectPeople first.`,
  );
};

const checkHappenedOnce = (person: Person, { type }: EventFacts): void => {
  const tag = eventTypes[type ?? 'other'];
  if (!onceOnlyTypes.includes(type) || !person.events.some((event) => event.tag === tag)) return;
  throw new AgentProblem(
    `The ${type} of ${person.name} is already in the tree. Read the eventId with getPerson and give it to change that event.`,
  );
};

const joinSources = (
  before: readonly ReferenceDraft[],
  given: readonly CitedSource[],
): readonly ReferenceDraft[] => {
  const corrections = new Map(
    given.flatMap((source) =>
      source.citation === undefined ? [] : [[source.citation, source] as const],
    ),
  );
  for (const citation of corrections.keys()) {
    if (before.some(({ index }) => index === citation)) continue;
    throw new AgentProblem(
      `The event has no source with the citation ${citation}. Use getPerson to read its sources.`,
    );
  }
  const corrected = before.map((reference) => {
    const { title = reference.title, page = reference.page } =
      corrections.get(reference.index) ?? {};
    return { ...reference, title, page };
  });
  const added = given
    .filter(({ citation }) => citation === undefined)
    .map(({ title = '', page = '' }) => {
      if (title.trim()) return { index: newReferenceIndex, title, page };
      throw new AgentProblem('Give the title of each new source.');
    });
  return [...corrected, ...added];
};

const textsReplaced = (
  { note, detail, sources = [] }: EventFacts,
  before: EventDraft,
): readonly string[] => [
  ...(note === undefined ? [] : [before.note]),
  ...(detail === undefined ? [] : [before.detail]),
  ...before.references
    .filter(({ index }) =>
      sources.some(({ citation, page }) => citation === index && page !== undefined),
    )
    .map(({ page }) => page),
];

export const planEvent = (
  open: OpenTree,
  personId: string,
  eventId: string | undefined,
  facts: EventFacts,
): PlannedChange => {
  const person = findPerson(open, personId);
  checkDate(facts.date);
  const current = eventId ? findEvent(open, person, eventId) : undefined;
  if (!current && !facts.type) throw new AgentProblem('Give the type of the new event.');
  if (!current) checkHappenedOnce(person, facts);
  const ownerId = current?.ownerId ?? ownerOfNewEvent(open, person, facts);
  const { type, partnerId: _, label, sources = [], ...rest } = facts;
  const before = current && readEventDraft(open.records, ownerId, current.index);
  const base = before ?? emptyEvent;
  if (eventId) checkWasReadInFull(eventId, textsReplaced(facts, base));
  const tag = type ? eventTypes[type] : base.tag;
  const draft = {
    ...base,
    ...rest,
    tag,
    customLabel: label ?? base.customLabel,
    references: joinSources(base.references, sources),
  };
  const name = draft.customLabel || translate(eventLabels[tag] ?? 'common.event');
  return {
    description: translate('agentLog.savedEvent', {
      person: person.name,
      event: name.toLowerCase(),
    }),
    change: (records) =>
      takeKnownCopies(saveEvent(records, ownerId, current?.index, draft), ownerId),
    personId,
  };
};

const describeRemoval = (open: OpenTree, person: Person, entry: Entry, entryId: string): string => {
  const { kind, ownerId, index } = entry;
  if (kind === 'event') {
    const { label } = findEvent(open, person, entryId);
    return translate('agentLog.removedEvent', {
      person: person.name,
      event: label.toLowerCase(),
    });
  }
  if (kind === 'name') {
    const name = person.otherNames.find((other) => other.index === index)?.name;
    return translate('nameForm.removed', { name });
  }
  if (kind === 'tie') {
    const otherId =
      ownerId === person.id
        ? person.associates.find((associate) => associate.index === index)?.personId
        : ownerId;
    const other = open.tree.people.get(otherId ?? '')?.name;
    return translate('relatives.isNoLongerConnectedHere', { person: other });
  }
  return translate(kind === 'note' ? 'noteForm.removedNote' : 'searchForm.removedSearch');
};

const removeCopyAt = (
  reference: Reference,
  position: number | undefined,
): RecordChange | undefined =>
  position === undefined ? undefined : (records) => removeCopy(records, reference, position);

const removeOwnFile = (ownerId: string, index: number | undefined): RecordChange | undefined =>
  index === undefined ? undefined : (records) => removePhoto(records, ownerId, index);

const planFileRemoval = (open: OpenTree, personId: string, fileId: string): PlannedChange => {
  const { media, reference } = findFile(open, findPerson(open, personId), fileId);
  const change = reference
    ? removeCopyAt(reference, media.position)
    : removeOwnFile(media.ownerId, media.index);
  if (!change) {
    throw new AgentProblem(
      'This file belongs to an event or to the source itself, and cannot be removed in Aner.',
    );
  }
  return {
    description:
      isPicture(media) && !reference
        ? translate('photoViewer.removedPhoto')
        : translate('attachment.removed', { name: media.title || baseNameOf(media.file) }),
    change,
    personId,
  };
};

export const planFile = (
  open: OpenTree,
  personId: string,
  fileId: string,
  { caption, isMainPhoto }: FileFacts,
): PlannedChange => {
  const { media, reference } = findFile(open, findPerson(open, personId), fileId);
  const { ownerId, index } = media;
  if (reference || index === undefined) {
    throw new AgentProblem(
      'Only files under "files" that belong to the person themselves can be changed. The copy of a source can be removed and added again.',
    );
  }
  if (isMainPhoto && (ownerId !== personId || !isPicture(media))) {
    throw new AgentProblem('Only a photo that belongs to the person can be their main photo.');
  }
  if (caption === undefined && !isMainPhoto) {
    throw new AgentProblem('Give a caption, or isMainPhoto as true.');
  }
  return {
    description: translate(
      caption === undefined
        ? 'photoViewer.changedMainPhoto'
        : isPicture(media)
          ? 'photoViewer.savedCaption'
          : 'attachment.savedName',
    ),
    change: (records) => {
      const captioned =
        caption === undefined ? records : captionPhoto(records, ownerId, index, caption.trim());
      return isMainPhoto ? preferPhoto(captioned, ownerId, index) : captioned;
    },
    personId,
  };
};

const readHighlightFacts = (facts: HighlightFacts): Highlight => {
  const { page = 1, shape = 'box', points: given, thickness, left, top, width, height } = facts;
  if (shape === 'highlighter' || shape === 'underline' || shape === 'arrow') {
    if (!given) {
      throw new AgentProblem(
        'A highlighter, an underline and an arrow have points instead of left and top.',
      );
    }
    const points = given.map(({ x, y }) => ({ x, y }));
    if (shape !== 'highlighter') return { page, shape, points };
    if (thickness === undefined) {
      throw new AgentProblem('A highlighter needs a thickness: how tall the writing is.');
    }
    return { page, shape, points, thickness };
  }
  if (left === undefined || top === undefined || width === undefined || height === undefined) {
    throw new AgentProblem('A box and a circle need left, top, width and height.');
  }
  return { page, shape, left, top, width, height };
};

export const planHighlights = (
  open: OpenTree,
  personId: string,
  fileId: string,
  highlights: readonly HighlightFacts[],
): PlannedChange => {
  const { media, reference } = findFile(open, findPerson(open, personId), fileId);
  if (!reference || !canBeViewed(media)) {
    throw new AgentProblem(
      'Only a picture or a PDF under the "copies" of a source can have highlights.',
    );
  }
  const wanted = highlights.map(readHighlightFacts);
  if (!wanted.every(isOnPage)) {
    throw new AgentProblem(
      'Every highlight has to be on the page: left, top, width and height are percent of it, and left + width and top + height are 100 at most. The points of a line are percent too: 2 for an arrow, and 2 to 20 for a highlighter and an underline. So is the thickness of a highlighter. Pages count from 1.',
    );
  }
  if (isPicture(media) && wanted.some(({ page }) => page > 1)) {
    throw new AgentProblem('A picture has only one page. Leave out the page.');
  }
  const name = media.title || baseNameOf(media.file);
  return {
    description: translate(
      wanted.length > 0 ? 'copyViewer.highlighted' : 'copyViewer.removedHighlights',
      { name },
    ),
    change: (records) => highlightCopy(records, reference, media.file, wanted),
    personId,
  };
};

export const planEntryRemoval = (
  open: OpenTree,
  personId: string,
  entryId: string,
): PlannedChange => {
  if (isFileId(entryId)) return planFileRemoval(open, personId, entryId);
  const person = findPerson(open, personId);
  const entry = findEntry(open, person, entryId);
  return {
    description: describeRemoval(open, person, entry, entryId),
    change: (records) => removeChildAt(records, entry.ownerId, entry.index),
    personId,
  };
};

const readKind = (kind: string): Pick<NameDraft, 'kind' | 'customKind'> => {
  if (kind in nameKindLabels) return { kind: kind as NameKind, customKind: '' };
  return { kind: kind.trim() ? 'other' : '', customKind: kind };
};

export const planName = (
  open: OpenTree,
  personId: string,
  nameId: string | undefined,
  { kind, ...facts }: NameFacts,
): PlannedChange => {
  const person = findPerson(open, personId);
  const index = nameId ? findEntry(open, person, nameId, 'name').index : undefined;
  const draft: NameDraft = {
    ...readNameDraft(open.records, personId, index),
    ...facts,
    ...(kind !== undefined && readKind(kind)),
  };
  const name = `${draft.givenName.trim()} ${draft.surname.trim()}`.trim();
  if (!name) throw new AgentProblem('Give at least a givenName or a surname.');
  return {
    description: translate('nameForm.saved', { name }),
    change: (records) => saveName(records, personId, index, draft),
    personId,
  };
};

export const planNote = (
  open: OpenTree,
  personId: string,
  noteId: string | undefined,
  text: string,
): PlannedChange => {
  const person = findPerson(open, personId);
  if (!text.trim()) throw new AgentProblem('The note is empty. Use removeEntry to remove a note.');
  const index = noteId ? findEntry(open, person, noteId, 'note').index : newNoteIndex;
  const before = person.notes.find((note) => note.index === index);
  if (noteId && before) checkWasReadInFull(noteId, [before.text]);
  return {
    description: translate('agentLog.noteAbout', { person: person.name }),
    change: (records) => saveNote(records, personId, index, text),
    personId,
  };
};

export const planSearch = (
  open: OpenTree,
  personId: string,
  searchId: string | undefined,
  facts: SearchFacts,
): PlannedChange => {
  const person = findPerson(open, personId);
  checkDate(facts.date);
  const index = searchId ? findEntry(open, person, searchId, 'search').index : newSearchIndex;
  const before = person.searches.find((search) => search.index === index);
  if (searchId && before && facts.result !== undefined) {
    checkWasReadInFull(searchId, [before.result]);
  }
  const draft: SearchDraft = {
    place: before?.place ?? '',
    result: before?.result ?? '',
    date: before ? (before.date?.text ?? '') : describeDay(new Date()),
    ...facts,
  };
  if (!draft.place.trim()) throw new AgentProblem('Say with place which record was searched.');
  return {
    description: translate('agentLog.searchFor', { person: person.name }),
    change: (records) => saveSearch(records, personId, index, draft),
    personId,
  };
};

const listFamilyTies = ({ tree }: OpenTree, person: Person, other: Person): readonly Relative[] =>
  listRelatives(tree, person)
    .filter(({ key }) => key !== 'associates')
    .flatMap(({ people }) => people)
    .filter((relative) => relative.person.id === other.id);

export const planDisconnection = (
  open: OpenTree,
  personId: string,
  otherPersonId: string,
): PlannedChange => {
  const person = findPerson(open, personId);
  const other = findPerson(open, otherPersonId);
  const detachments = listFamilyTies(open, person, other).flatMap(({ detach }) => detach ?? []);
  if (detachments.length === 0) {
    throw new AgentProblem(
      `${other.name} is not a parent, partner, child or full sibling of ${person.name}. Somebody under "others" in getPerson is removed with removeEntry.`,
    );
  }
  return {
    description: translate('relatives.isNoLongerConnectedHere', { person: other.name }),
    change: (records) => detachments.reduce((current, detach) => detach(current), records),
    personId,
  };
};

export const planParentKind = (
  open: OpenTree,
  personId: string,
  parentId: string,
  kind: ParentKind,
): PlannedChange => {
  const person = findPerson(open, personId);
  const parent = findPerson(open, parentId);
  const bond = listFamilyTies(open, person, parent).find(
    (relative) => relative.bond?.childId === personId,
  )?.bond;
  if (!bond) throw new AgentProblem(`${parent.name} is not a parent of ${person.name}.`);
  return {
    description: translate('relatives.connectionChanged'),
    change: (records) => setParentKinds(records, bond, { ...bond.kinds, [bond.slot]: kind }),
    personId,
  };
};

export const planMerge = (
  open: OpenTree,
  keptPersonId: string,
  otherPersonId: string,
): PlannedChange => {
  const kept = findPerson(open, keptPersonId);
  const other = findPerson(open, otherPersonId);
  if (kept === other || !listMergeCandidates(open.tree, kept).includes(other)) {
    throw new AgentProblem(
      `${kept.name} and ${other.name} cannot be the same person: they are partners, one is an ancestor of the other, or they are not of the same sex.`,
    );
  }
  return {
    description: translate('mergeForm.isNowOnePerson', { person: kept.name }),
    change: (records) => mergePeople(records, kept.id, other.id),
    personId: kept.id,
  };
};

const checkIsSource = ({ records }: OpenTree, sourceId: string): void => {
  if (findRecord(records, sourceId)?.tag === 'SOUR') return;
  throw new AgentProblem(`There is no source with the id "${sourceId}". Use findSources.`);
};

export const planSource = (
  open: OpenTree,
  sourceId: string,
  facts: Partial<SourceDraft>,
): PlannedChange => {
  checkIsSource(open, sourceId);
  const draft = { ...readSourceDraft(open.records, sourceId), ...facts };
  if (!draft.title.trim()) throw new AgentProblem('A source needs a title.');
  const joinsAnother = findTwins(open.records, sourceId, draft).length > 0;
  return {
    description: translate(joinsAnother ? 'sourceForm.merged' : 'sourceForm.saved'),
    change: (records) => saveSource(records, sourceId, draft),
  };
};

export const planRepeatedSources = (): PlannedChange => ({
  description: translate('sourcesPage.mergedRepeated'),
  change: joinRepeatedSources,
});

export const planUnusedSources = (open: OpenTree, sourceId: string | undefined): PlannedChange => {
  if (sourceId) {
    checkIsSource(open, sourceId);
    if (!findUnusedSources(open.records).some(({ id }) => id === sourceId)) {
      throw new AgentProblem('That source is in use. Remove it from the facts it tells first.');
    }
  }
  return {
    description: translate(sourceId ? 'sourceForm.removed' : 'sourcesPage.removedUnused'),
    change: (records) => removeUnusedSources(records, sourceId),
  };
};

export const planStartPerson = (open: OpenTree, personId: string): PlannedChange => {
  const { name } = findPerson(open, personId);
  return {
    description: translate('welcome.treeNowStartsFrom', { person: name }),
    change: (records) => setStartPerson(records, personId),
    personId,
    isPreference: true,
  };
};

export const planHiddenStep = (open: OpenTree, stepId: string): PlannedChange => {
  const step = findSteps(open).find(({ key }) => key === stepId);
  if (!step) {
    throw new AgentProblem(`There is no step with the id "${stepId}". Use getNextSteps.`);
  }
  return {
    description: translate('agentLog.hidStep', { step: step.title }),
    change: (records) => dismissStep(records, step.person.id, nameOfStep(step)),
    personId: step.person.id,
  };
};

export const planShownSteps = (): PlannedChange => ({
  description: translate('nextStepsPage.allHiddenStepsAreBack'),
  change: restoreSteps,
});
