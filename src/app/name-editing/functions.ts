import { readNameKind } from '../family-tree/functions';
import { createRecord, valueOf } from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import {
  changeName,
  changeRecord,
  findRecord,
  replaceChildAt,
  splitName,
  withChildren,
} from '../tree-editing/functions';
import { emptyName } from './constants';
import { NameDraft } from './models';

const readDraft = (name: GedcomRecord | undefined): NameDraft => {
  if (!name) return emptyName;
  const { given, surname } = splitName(name.value);
  const { kind, words } = readNameKind(name);
  return {
    givenName: given,
    surname: surname || valueOf(name, 'SURN'),
    kind: kind ?? (words ? 'other' : ''),
    customKind: words,
  };
};

export const readNameDraft = (
  records: GedcomRecords,
  personId: string,
  index: number | undefined,
): NameDraft => readDraft(findRecord(records, personId)?.children[index ?? -1]);

const writeKind = (name: GedcomRecord, { kind, customKind }: NameDraft): GedcomRecord => {
  const value = kind === 'other' ? customKind.trim() || kind : kind;
  const position = name.children.findIndex(({ tag }) => tag === 'TYPE');
  const type = value ? createRecord('TYPE', value) : undefined;
  if (position >= 0) return replaceChildAt(name, position, type);
  return type ? withChildren(name, [type, ...name.children]) : name;
};

const writeName = (current: GedcomRecord | undefined, draft: NameDraft): GedcomRecord => {
  const before = readDraft(current);
  const [givenName, surname] = [draft.givenName.trim(), draft.surname.trim()];
  const isRenamed = givenName !== before.givenName || surname !== before.surname;
  const name = current ?? createRecord('NAME');
  const renamed = isRenamed ? changeName(name, givenName, surname) : name;
  const isKindKept =
    draft.kind === before.kind &&
    (draft.kind !== 'other' || draft.customKind.trim() === before.customKind);
  return isKindKept ? renamed : writeKind(renamed, draft);
};

// The first name is the one a person is known by, so a new one goes after those already there.
export const saveName = (
  records: GedcomRecords,
  personId: string,
  index: number | undefined,
  draft: NameDraft,
): GedcomRecords =>
  changeRecord(records, personId, (person) => {
    if (index !== undefined) {
      return replaceChildAt(person, index, writeName(person.children[index], draft));
    }
    const end = person.children.findLastIndex(({ tag }) => tag === 'NAME') + 1;
    return withChildren(person, person.children.toSpliced(end, 0, writeName(undefined, draft)));
  });
