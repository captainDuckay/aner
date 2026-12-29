import { TranslationKey } from '../language/types';

export interface AppearanceOption {
  readonly value: '' | 'light' | 'dark';
  readonly name: TranslationKey;
}
