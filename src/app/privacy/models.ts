import { TranslationKey } from '../language/types';

export interface KeptItem {
  readonly what: TranslationKey;
  readonly why: TranslationKey;
}
