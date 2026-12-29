import { TranslationKey } from '../language/types';

export interface NameInFamily {
  readonly name: string;
  readonly reason: TranslationKey;
}

export interface CountryOfNames {
  readonly name: TranslationKey;
  readonly change: TranslationKey;
}
