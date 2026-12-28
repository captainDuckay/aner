import { eventLabels } from '../family-tree/constants';
import { partnershipsOf } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { coupleEventTags, customEventTag, personEventTags } from '../tree-editing/constants';
import { EventChoice } from './models';

const onceOnlyTags = ['BIRT', 'DEAT'];
const customLabel = 'Something else';

export const joinChoice = (ownerId: string, tag: string): string => `${ownerId}|${tag}`;

export const splitChoice = (choice: string): { readonly ownerId: string; readonly tag: string } => {
  const [ownerId, tag] = choice.split('|');
  return { ownerId, tag };
};

const labelOf = (tag: string): string => (tag === customEventTag ? customLabel : eventLabels[tag]);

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
        label: `${labelOf(tag)} with ${partner?.name}`,
      })),
    );
  if (currentTag === undefined) return [...own, ...shared];
  const choices = [...own, ...shared].filter(({ value }) => splitChoice(value).ownerId === ownerId);
  const current = joinChoice(ownerId, currentTag);
  return choices.some(({ value }) => value === current)
    ? choices
    : [{ value: current, label: labelOf(currentTag) }, ...choices];
};

const detailLabels: Readonly<Record<string, string>> = {
  OCCU: 'Occupation',
  EDUC: 'School or subject',
  RELI: 'Religion',
  TITL: 'Title',
  NATI: 'Nationality',
};

export const detailLabelOf = (tag: string, detail: string): string =>
  detailLabels[tag] ?? (detail ? 'Details' : '');
