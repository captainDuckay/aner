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

  readonly #window = inject(DOCUMENT).defaultView;

  constructor() {
    const dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
    inject(DestroyRef).onDestroy(() => this.editor.close());
    afterRenderEffect(() => {
      if (this.editor.isOpen() && this.content()) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }

  // Browsers remember that a module failed, so only a new page asks for it again.
  protected loadAgain(): void {
    this.#window?.location.reload();
  }
}
