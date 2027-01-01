import { AgentProblem } from '../agent-answers/agent-problem';
import { eventTypes } from '../agent-answers/constants';
import { findEvent, findPerson } from '../agent-answers/functions';
import { OpenTree } from '../agent-answers/models';
import { interpretDate } from '../dates/functions';
import { eventLabels, nameKindLabels } from '../family-tree/constants';
import { parentsIn, parentsOf, partnersOf, partnershipsOf } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { Doubt, NameKind } from '../family-tree/types';
import { translate } from '../language/functions';
import { saveName } from '../name-editing/functions';
import { NameDraft } from '../name-editing/models';
import { familiesWithoutPartner, namesOfChildren } from '../relative-form/functions';
import { describeDay } from '../searches/functions';
import { takeKnownCopies } from '../source-copies/functions';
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
  findRecord,
  linkRelative,
  newPersonId,
  readEventDraft,
  readPersonDraft,
  removeChildAt,
  removePerson,
  saveEvent,
  saveNote,
  saveSearch,
  setParentLink,
  updatePerson,
} from '../tree-editing/functions';
import { PersonDraft, RelativeLink } from '../tree-editing/models';
import { Relation } from '../tree-editing/types';
import {
  Connection,
  EventFacts,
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

const relationOf = (relation: LinkName): Relation =>
  relation === 'godparent' || relation === 'witness' ? 'associate' : relation;

const checkParentIsFree = (
  { tree }: OpenTree,
  person: Person,
  relation: 'father' | 'mother',
): void => {
  const parent = parentsOf(tree, person)[relation];
  if (!parent) return;
  throw new AgentProblem(
    `${person.name} already has a ${relation}: ${parent.name} (${parent.id}). Use updatePerson to correct that person.`,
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
  if (relation === 'godparent' || relation === 'witness') {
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
  const tag = type ? eventTypes[type] : base.tag;
  const draft = {
    ...base,
    ...rest,
    tag,
    customLabel: label ?? base.customLabel,
    references: [
      ...base.references,
      ...sources.map(({ title, page = '' }) => ({ index: newReferenceIndex, title, page })),
    ],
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

export const planEventRemoval = (
  open: OpenTree,
  personId: string,
  eventId: string,
): PlannedChange => {
  const person = findPerson(open, personId);
  const { ownerId, index, label } = findEvent(open, person, eventId);
  return {
    description: translate('agentLog.removedEvent', {
      person: person.name,
      event: label.toLowerCase(),
    }),
    change: (records) => removeChildAt(records, ownerId, index),
    personId,
  };
};

export const planName = (
  open: OpenTree,
  personId: string,
  { givenName = '', surname = '', kind = '' }: NameFacts,
): PlannedChange => {
  findPerson(open, personId);
  const name = `${givenName.trim()} ${surname.trim()}`.trim();
  if (!name) throw new AgentProblem('Give at least a givenName or a surname.');
  const isKnownKind = kind in nameKindLabels;
  const draft: NameDraft = {
    givenName,
    surname,
    kind: isKnownKind ? (kind as NameKind) : kind.trim() ? 'other' : '',
    customKind: isKnownKind ? '' : kind,
  };
  return {
    description: translate('nameForm.saved', { name }),
    change: (records) => saveName(records, personId, undefined, draft),
    personId,
  };
};

export const planNote = (open: OpenTree, personId: string, text: string): PlannedChange => {
  const { name } = findPerson(open, personId);
  if (!text.trim()) throw new AgentProblem('The note is empty.');
  return {
    description: translate('agentLog.noteAbout', { person: name }),
    change: (records) => saveNote(records, personId, newNoteIndex, text),
    personId,
  };
};

export const planSearch = (
  open: OpenTree,
  personId: string,
  { place, result = '', date = describeDay(new Date()) }: SearchFacts,
): PlannedChange => {
  const { name } = findPerson(open, personId);
  checkDate(date);
  return {
    description: translate('agentLog.searchFor', { person: name }),
    change: (records) => saveSearch(records, personId, newSearchIndex, { place, result, date }),
    personId,
  };
};
