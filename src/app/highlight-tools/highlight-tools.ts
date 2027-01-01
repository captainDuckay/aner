import { Component, computed, input, model, output } from '@angular/core';
import { MsrCircleIconComponent } from '@captains-chest/material-symbols-rounded-icons/circle';
import { MsrDeleteIconComponent } from '@captains-chest/material-symbols-rounded-icons/delete';
import { MsrFormatUnderlinedIconComponent } from '@captains-chest/material-symbols-rounded-icons/format-underlined';
import { MsrNorthWestIconComponent } from '@captains-chest/material-symbols-rounded-icons/north-west';
import { MsrRectangleIconComponent } from '@captains-chest/material-symbols-rounded-icons/rectangle';
import { HighlightShape } from '../copy-highlights/types';
import { Translate } from '../language/translate';
import { TranslationKey } from '../language/types';

const howToDraw: Readonly<Record<HighlightShape, TranslationKey>> = {
  box: 'highlightTools.howToDraw',
  circle: 'highlightTools.howToDraw',
  underline: 'highlightTools.howToUnderline',
  arrow: 'highlightTools.howToPoint',
};
const howToCorrect: Readonly<Partial<Record<HighlightShape, TranslationKey>>> = {
  underline: 'highlightTools.howToBend',
  arrow: 'highlightTools.howToAim',
};

@Component({
  selector: 'app-highlight-tools',
  imports: [
    MsrCircleIconComponent,
    MsrDeleteIconComponent,
    MsrFormatUnderlinedIconComponent,
    MsrNorthWestIconComponent,
    MsrRectangleIconComponent,
    Translate,
  ],
  templateUrl: './highlight-tools.html',
  styleUrl: './highlight-tools.scss',
})
export class HighlightTools {
  readonly tool = model<HighlightShape>();
  readonly selected = input<HighlightShape>();
  readonly place = output<HighlightShape>();
  readonly remove = output();

  protected readonly shapes: readonly HighlightShape[] = ['box', 'circle', 'underline', 'arrow'];
  protected readonly labels: Readonly<Record<HighlightShape, TranslationKey>> = {
    box: 'highlightTools.box',
    circle: 'highlightTools.circle',
    underline: 'highlightTools.underline',
    arrow: 'highlightTools.arrow',
  };
  protected readonly hint = computed(() => {
    const [tool, selected] = [this.tool(), this.selected()];
    return tool ? howToDraw[tool] : selected && howToCorrect[selected];
  });

  // Nobody can draw with the keyboard, so it puts a highlight on the page to move with the arrows.
  protected choose(shape: HighlightShape, isByKeyboard: boolean): void {
    if (isByKeyboard) this.place.emit(shape);
    else this.tool.update((tool) => (tool === shape ? undefined : shape));
  }
}
