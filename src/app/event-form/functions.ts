import { eventLabels } from '../family-tree/constants';
import { isNameChange, partnershipsOf } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { TranslationKey } from '../language/types';
import {
  coupleEventTags,
  customEventTag,
  nameChangeTag,
  personEventTags,
} from '../tree-editing/constants';
import { EventDraft } from '../tree-editing/models';
import { EventChoice } from './models';

const onceOnlyTags = ['BIRT', 'DEAT'];

export const joinChoice = (ownerId: string, tag: string): string => `${ownerId}|${tag}`;

export const splitChoice = (choice: string): { readonly ownerId: string; readonly tag: string } => {
  const [ownerId, tag] = choice.split('|');
  return { ownerId, tag };
};

const ownLabels: Readonly<Record<string, TranslationKey>> = {
  [customEventTag]: 'eventForm.somethingElse',
  [nameChangeTag]: 'familyTree.nameChange',
};

const labelOf = (tag: string): string => translate(ownLabels[tag] ?? eventLabels[tag]);

export const chooseTag = ({ tag, customLabel }: EventDraft): string =>
  tag === customEventTag && isNameChange(customLabel) ? nameChangeTag : tag;

export const applyChoice = (draft: EventDraft, chosenTag: string): EventDraft => {
  const wasNameChange = isNameChange(draft.customLabel);
  if (chosenTag !== nameChangeTag) {
    const isLeft = wasNameChange && chosenTag !== customEventTag;
    return { ...draft, tag: chosenTag, customLabel: isLeft ? '' : draft.customLabel };
  }
  return {
    ...draft,
    tag: customEventTag,
    customLabel: wasNameChange ? draft.customLabel : translate('familyTree.nameChange'),
  };
};

export const listEventChoices = (
  tree: FamilyTree,
  person: Person,
  ownerId: string,
  currentTag: string | undefined,
): readonly EventChoice[] => {
  const isRecorded = (tag: string) => person.events.some((event) => event.tag === tag);
  const own = personEventTags
    .filter((tag) => tag === currentTag || !onceOnlyTags.includes(tag) || !isRecorded(tag))
    .map((tag) => ({ value: joinChoice(person.id, tag), label: labelOf(tag) }));
  const shared = partnershipsOf(tree, person)
    .filter(({ partner }) => partner)
    .flatMap(({ family, partner }) =>
      coupleEventTags.map((tag) => ({
        value: joinChoice(family.id, tag),
        label: translate('eventForm.with', { event: labelOf(tag), partner: partner?.name }),
      })),
    );
  if (currentTag === undefined) return [...own, ...shared];
  const choices = [...own, ...shared].filter(({ value }) => splitChoice(value).ownerId === ownerId);
  const current = joinChoice(ownerId, currentTag);
  return choices.some(({ value }) => value === current)
    ? choices
    : [{ value: current, label: labelOf(currentTag) }, ...choices];
};

const detailLabels: Readonly<Record<string, TranslationKey>> = {
  [nameChangeTag]: 'eventForm.newName',
  OCCU: 'common.occupation',
  EDUC: 'eventForm.schoolOrSubject',
  RELI: 'common.religion',
  TITL: 'common.title',
  NATI: 'common.nationality',
};

export const detailLabelOf = (tag: string, detail: string): string => {
  const label = detailLabels[tag] ?? (detail ? 'eventForm.details' : undefined);
  return label ? translate(label) : '';
};
