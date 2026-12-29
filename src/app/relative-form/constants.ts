import { AssociateRole } from '../family-tree/types';
import { TranslationKey } from '../language/types';

export const associateRoleNames: readonly {
  readonly role: AssociateRole;
  readonly label: TranslationKey;
}[] = [
  { role: 'godparent', label: 'familyTree.godparent' },
  { role: 'witness', label: 'familyTree.witness' },
  { role: 'friend', label: 'familyTree.friend' },
  { role: 'neighbour', label: 'familyTree.neighbour' },
];
