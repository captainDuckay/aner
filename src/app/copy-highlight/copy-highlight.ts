import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { moveWithKey } from '../copy-highlights/functions';
import { HighlightedArea } from '../copy-highlights/types';
import { translate } from '../language/functions';

@Component({
  selector: 'button[app-copy-highlight]',
  template: '',
  styleUrl: './copy-highlight.scss',
  host: {
    type: 'button',
    '[attr.aria-label]': 'label()',
    '[attr.aria-pressed]': 'canEdit() ? isSelected() : null',
    '[class.is-circle]': "shown().shape === 'circle'",
    '[style.left.%]': 'shown().left',
    '[style.top.%]': 'shown().top',
    '[style.width.%]': 'shown().width',
    '[style.height.%]': 'shown().height',
    '(keydown)': 'onKeydown($event)',
    '(keyup)': 'finishMoving()',
    '(blur)': 'finishMoving()',
  },
})
export class CopyHighlight {
  readonly highlight = input.required<HighlightedArea>();
  readonly number = input.required<number>();
  readonly isSelected = input(false);
  readonly canEdit = input(false);
  readonly move = output<HighlightedArea>();
  readonly remove = output();

  protected readonly label = computed(() =>
    translate('copyViewer.highlightNumber', { number: this.number() }),
  );
  // Holding a key down moves it many times, and counts as one change when the key is let go.
  // What was saved before can arrive while the next key is down, and should not undo that one.
  #isHoldingKey = false;
  protected readonly shown = linkedSignal<HighlightedArea, HighlightedArea>({
    source: this.highlight,
    computation: (saved, before) => (before && this.#isHoldingKey ? before.value : saved),
  });

  constructor() {
    const button = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      if (this.isSelected()) button.focus({ preventScroll: true });
    });
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.canEdit() || event.ctrlKey || event.metaKey || event.altKey) return;
    const isRemoving = ['Delete', 'Backspace'].includes(event.key);
    const moved = moveWithKey(this.shown(), event.key, event.shiftKey);
    if (!isRemoving && !moved) return;
    event.preventDefault();
    event.stopPropagation();
    this.#isHoldingKey = moved !== undefined;
    if (moved) this.shown.set(moved);
    else this.remove.emit();
  }

  protected finishMoving(): void {
    this.#isHoldingKey = false;
    if (this.shown() !== this.highlight()) this.move.emit(this.shown());
  }
}
