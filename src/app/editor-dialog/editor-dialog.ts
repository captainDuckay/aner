import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  inject,
  viewChild,
} from '@angular/core';
import { Editor } from '../editor/editor';
import { EditorForms } from '../editor-forms/editor-forms';
import { Translate } from '../language/translate';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'dialog[app-editor-dialog]',
  imports: [EditorForms, Translate],
  templateUrl: './editor-dialog.html',
  styleUrl: './editor-dialog.scss',
  host: { '(close)': 'editor.leave()', '(input)': 'editor.trackTyping(true)' },
})
export class EditorDialog {
  protected readonly editor = inject(Editor);
  protected readonly content = viewChild('content');

  readonly #document = inject(DOCUMENT);
  readonly #store = inject(TreeStore);
  #hasLostFocus = false;

  constructor() {
    const dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
    inject(DestroyRef).onDestroy(() => this.editor.close());
    afterRenderEffect(() => {
      if (this.editor.isOpen() && this.content()) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) {
        dialog.close();
        this.#hasLostFocus = this.#document.activeElement === this.#document.body;
      }
    });
    afterRenderEffect(() => {
      if (this.#store.selected() && !this.editor.isOpen()) this.#focusChosenPerson();
    });
  }

  // Browsers remember that a module failed, so only a new page asks for it again.
  protected loadAgain(): void {
    this.#document.defaultView?.location.reload();
  }

  // Browsers give the focus back to the button that opened the form, but a new person replaces it.
  #focusChosenPerson(): void {
    if (this.#hasLostFocus) this.#document.querySelector<HTMLElement>('.is-selected')?.focus();
    this.#hasLostFocus = false;
  }
}
