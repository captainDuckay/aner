import { Component, model, output } from '@angular/core';
import { MsrCircleIconComponent } from '@captains-chest/material-symbols-rounded-icons/circle';
import { MsrFormatUnderlinedIconComponent } from '@captains-chest/material-symbols-rounded-icons/format-underlined';
import { MsrInkHighlighterIconComponent } from '@captains-chest/material-symbols-rounded-icons/ink-highlighter';
import { MsrNorthWestIconComponent } from '@captains-chest/material-symbols-rounded-icons/north-west';
import { MsrRectangleIconComponent } from '@captains-chest/material-symbols-rounded-icons/rectangle';
import { HighlightShape } from '../copy-highlights/types';
import { Translate } from '../language/translate';
import { shapeNames } from './constants';

@Component({
  selector: 'app-highlight-tools',
  imports: [
    MsrCircleIconComponent,
    MsrFormatUnderlinedIconComponent,
    MsrInkHighlighterIconComponent,
    MsrNorthWestIconComponent,
    MsrRectangleIconComponent,
    Translate,
  ],
  templateUrl: './highlight-tools.html',
  styleUrl: './highlight-tools.scss',
})
export class HighlightTools {
  readonly tool = model<HighlightShape>();
  readonly place = output<HighlightShape>();

  protected readonly shapes: readonly HighlightShape[] = [
    'box',
    'circle',
    'highlighter',
    'underline',
    'arrow',
  ];
  protected readonly names = shapeNames;

  // Nobody can draw with the keyboard, so it puts a highlight on the page to move with the arrows.
  protected choose(shape: HighlightShape, isByKeyboard: boolean): void {
    if (isByKeyboard) this.place.emit(shape);
    else this.tool.update((tool) => (tool === shape ? undefined : shape));
  }
}
