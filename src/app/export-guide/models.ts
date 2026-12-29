import { TranslationKey } from '../language/types';

export interface ExportGuideText {
  readonly service: TranslationKey;
  readonly anchor: string;
  readonly steps: readonly TranslationKey[];
  readonly remark?: TranslationKey;
}
