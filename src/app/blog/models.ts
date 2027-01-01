import { Type } from '@angular/core';
import { FamilyLine } from '../kinship/types';
import { TranslationKey } from '../language/types';

export interface Post {
  readonly path: string;
  readonly component: Type<unknown>;
  readonly title: TranslationKey;
  readonly description: TranslationKey;
  readonly topic: FamilyLine;
  readonly published: string;
}
