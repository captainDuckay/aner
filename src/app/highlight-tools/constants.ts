import { HighlightShape } from '../copy-highlights/types';
import { TranslationKey } from '../language/types';

export const shapeNames: Readonly<Record<HighlightShape, TranslationKey>> = {
  box: 'highlightTools.box',
  circle: 'highlightTools.circle',
  underline: 'highlightTools.underline',
  arrow: 'highlightTools.arrow',
};
