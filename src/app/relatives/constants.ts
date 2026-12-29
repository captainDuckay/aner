import { ParentKind } from '../family-tree/types';
import { TranslationKey } from '../language/types';

export const bondLabels: Readonly<Record<ParentKind, TranslationKey>> = {
  birth: 'relatives.byBirth',
  adopted: 'relatives.adopted',
  foster: 'relatives.fosterChild',
  step: 'relatives.stepchild',
};
