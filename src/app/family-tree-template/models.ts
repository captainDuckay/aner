import type { Language, TranslationKey } from '../language/types';

export interface FamilyTreeTemplate {
  readonly name: 'ancestors4' | 'ancestors5' | 'fan' | 'family';
  readonly title: TranslationKey;
  readonly use: TranslationKey;
  readonly isUpright: boolean;
  readonly files: Readonly<Record<Language, string>>;
}
