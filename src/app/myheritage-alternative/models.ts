import { TranslationKey } from '../language/types';

export interface ComparisonRow {
  readonly subject: TranslationKey;
  readonly aner: TranslationKey;
  readonly myheritage: TranslationKey;
}
