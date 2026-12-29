import { Language, TranslationKey } from '../language/types';

interface ArchiveAddress {
  readonly name: string;
  readonly url: string;
}

export interface Archive extends ArchiveAddress {
  readonly inLanguage?: Partial<Readonly<Record<Language, ArchiveAddress>>>;
  readonly holds: TranslationKey;
}

export interface Country {
  readonly name: TranslationKey;
  readonly placeNames: readonly string[];
  readonly regions?: readonly string[];
  readonly regionCodes?: readonly string[];
  readonly regionEnding?: string;
  readonly archives: readonly Archive[];
}
