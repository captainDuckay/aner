import { TranslationKey } from '../language/types';

export interface ChartPaper {
  readonly generation: number;
  readonly fan: TranslationKey;
  readonly tree: TranslationKey;
}
