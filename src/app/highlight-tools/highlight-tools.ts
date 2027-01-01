import { Component, input, model, output } from '@angular/core';
import { MsrCircleIconComponent } from '@captains-chest/material-symbols-rounded-icons/circle';
import { MsrDeleteIconComponent } from '@captains-chest/material-symbols-rounded-icons/delete';
import { MsrRectangleIconComponent } from '@captains-chest/material-symbols-rounded-icons/rectangle';
import { HighlightShape } from '../copy-highlights/types';
import { Translate } from '../language/translate';
import { TranslationKey } from '../language/types';

@Component({
  selector: 'app-highlight-tools',
  imports: [MsrCircleIconComponent, MsrDeleteIconComponent, MsrRectangleIconComponent, Translate],
  templateUrl: './highlight-tools.html',
  styleUrl: './highlight-tools.scss',
})
export class HighlightTools {
  readonly tool = model<HighlightShape>();
  readonly hasSelected = input(false);
  readonly place = output<HighlightShape>();
  readonly remove = output();

  protected readonly shapes: readonly HighlightShape[] = ['box', 'circle'];
  protected readonly labels: Readonly<Record<HighlightShape, TranslationKey>> = {
    box: 'highlightTools.box',
    circle: 'highlightTools.circle',
  };

  // Nobody can draw with the keyboard, so it puts a highlight on the page to move with the arrows.
  protected choose(shape: HighlightShape, isByKeyboard: boolean): void {
    if (isByKeyboard) this.place.emit(shape);
    else this.tool.update((tool) => (tool === shape ? undefined : shape));
  }
}
