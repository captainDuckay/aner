import { FamilyLine } from '../kinship/types';
import { TranslationKey } from '../language/types';
import { StoryScene } from '../story-art/models';

export type EssayLayout = 'split' | 'flipped' | 'sanctuary' | 'manifesto';

export interface EssayPart {
  readonly number: string;
  readonly layout: EssayLayout;
  readonly accent: FamilyLine;
  readonly heading: TranslationKey;
  readonly scene?: StoryScene;
  readonly paragraphs: readonly TranslationKey[];
}
