import { Type } from '@angular/core';
import { FamilyLine } from '../kinship/types';
import { TranslationKey } from '../language/types';
import { Tag } from './types';

export interface Article {
  readonly path: string;
  readonly load: () => Promise<Type<unknown>>;
  readonly name: TranslationKey;
  readonly title: TranslationKey;
  readonly description: TranslationKey;
  readonly tags: readonly Tag[];
  readonly updated: string;
}

export interface GuideSection {
  readonly anchor: string;
  readonly name: TranslationKey;
  readonly holds: TranslationKey;
  readonly line: FamilyLine;
  readonly articles: readonly Article[];
}

export interface TagDetails {
  readonly name: TranslationKey;
  readonly title: TranslationKey;
  readonly holds: TranslationKey;
}

export interface Neighbours {
  readonly previous?: Article;
  readonly next?: Article;
}
