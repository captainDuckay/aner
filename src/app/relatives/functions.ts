import { parentKindsOf } from '../family-tree/functions';
import { Family, Partnership, Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Bond } from './models';

export const describeBond = (child: Person, family: Family, parentId: string): Bond => {
  const { father, mother } = parentKindsOf(child, family.id);
  return {
    childId: child.id,
    slot: family.fatherId === parentId ? 'father' : 'mother',
    kinds: {
      father: family.fatherId ? father : undefined,
      mother: family.motherId ? mother : undefined,
    },
  };
};

export const describeMarriage = ({ family }: Partnership): string => {
  const marriage = family.events.find(({ tag }) => tag === 'MARR');
  return marriage?.date ? translate('relatives.married', { date: marriage.date.text }) : '';
};
