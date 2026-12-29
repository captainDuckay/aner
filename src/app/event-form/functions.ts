import { eventLabels } from '../family-tree/constants';
import { partnershipsOf } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { TranslationKey } from '../language/types';
import { coupleEventTags, customEventTag, personEventTags } from '../tree-editing/constants';
import { EventChoice } from './models';

const onceOnlyTags = ['BIRT', 'DEAT'];

export const joinChoice = (ownerId: string, tag: string): string => `${ownerId}|${tag}`;

export const splitChoice = (choice: string): { readonly ownerId: string; readonly tag: string } => {
  const [ownerId, tag] = choice.split('|');
  return { ownerId, tag };
};

const labelOf = (tag: string): string =>
  translate(tag === customEventTag ? 'eventForm.somethingElse' : eventLabels[tag]);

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
