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

@Component({
  selector: 'dialog[app-editor-dialog]',
  imports: [EditorForms],
  templateUrl: './editor-dialog.html',
  styleUrl: './editor-dialog.scss',
  host: { '(close)': 'editor.leave()', '(input)': 'editor.trackTyping(true)' },
})
export class EditorDialog {
  protected readonly editor = inject(Editor);
  protected readonly forms = viewChild('forms');

  constructor() {
    const dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
    inject(DestroyRef).onDestroy(() => this.editor.close());
    afterRenderEffect(() => {
      if (this.editor.isOpen() && this.forms()) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }
}
