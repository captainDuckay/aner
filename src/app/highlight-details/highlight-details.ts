import { Component, computed, input, linkedSignal, model, output } from '@angular/core';
import { MsrDeleteIconComponent } from '@captains-chest/material-symbols-rounded-icons/delete';
import { MsrFormatUnderlinedIconComponent } from '@captains-chest/material-symbols-rounded-icons/format-underlined';
import { isLine, isSameLine, raiseLine } from '../copy-highlights/functions';
import { Highlight, HighlightShape, HighlightedLine } from '../copy-highlights/types';
import { shapeNames } from '../highlight-tools/constants';
import { Translate } from '../language/translate';
import { TranslationKey } from '../language/types';
import { Size } from '../pan-zoom/models';
import { ValueSlider } from '../value-slider/value-slider';
import { mostRaised, raiseStep } from './constants';
import { RaisedLine } from './models';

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
  selector: 'aside[app-highlight-details]',
  imports: [MsrDeleteIconComponent, MsrFormatUnderlinedIconComponent, Translate, ValueSlider],
  templateUrl: './highlight-details.html',
  styleUrl: './highlight-details.scss',
})
export class HighlightDetails {
  readonly tool = input<HighlightShape>();
  readonly selected = input<Highlight>();
  readonly page = input.required<Size>();
  readonly canEdit = input(false);
  readonly isWritingMissing = input(false);
  readonly transparency = model.required<number>();
  readonly raise = output<HighlightedLine>();
  readonly settle = output();
  readonly findWriting = output<HighlightedLine>();
  readonly remove = output();

  protected readonly mostRaised = mostRaised;
  protected readonly raiseStep = raiseStep;
  protected readonly name = computed<TranslationKey>(() => {
    const shape = this.tool() ?? this.selected()?.shape;
    return shape ? shapeNames[shape] : 'highlightDetails.title';
  });
  protected readonly hint = computed<TranslationKey | undefined>(() => {
    if (!this.canEdit()) return undefined;
    const [tool, selected] = [this.tool(), this.selected()];
    if (tool) return howToDraw[tool];
    return selected ? howToCorrect[selected.shape] : 'highlightDetails.howToStart';
  });
  protected readonly correctable = computed(() =>
    this.canEdit() && !this.tool() ? this.selected() : undefined,
  );
  readonly #underline = computed(() => {
    const highlight = this.correctable();
    return highlight && isLine(highlight) && highlight.shape === 'underline'
      ? highlight
      : undefined;
  });
  // Stays where it was put when the line is saved there, and starts over when the line was moved in
  // another way.
  protected readonly raised = linkedSignal<HighlightedLine | undefined, RaisedLine | undefined>({
    source: this.#underline,
    computation: (line, before) => {
      if (!line) return undefined;
      const last = before?.value;
      const isWhereItWasPut =
        last !== undefined &&
        last.from.page === line.page &&
        isSameLine(line, raiseLine(last.from, last.by, this.page()));
      return isWhereItWasPut ? last : { from: line, by: 0 };
    },
  });
  protected readonly raisedText = computed(() => {
    const by = this.raised()?.by ?? 0;
    return by > 0 ? `+${by}` : String(by).replace('-', '−');
  });

  protected raiseBy(by: number): void {
    const raised = this.raised();
    if (!raised) return;
    this.raised.set({ ...raised, by });
    this.raise.emit(raiseLine(raised.from, by, this.page()));
  }
}
