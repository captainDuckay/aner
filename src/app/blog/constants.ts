import { FamilyLine } from '../kinship/types';
import { TranslationKey } from '../language/types';

export const topicNames: Readonly<Record<FamilyLine, TranslationKey>> = {
  ff: 'blog.yourTree',
  fm: 'blog.printAndShare',
  mf: 'blog.research',
  mm: 'blog.aboutAner',
};
