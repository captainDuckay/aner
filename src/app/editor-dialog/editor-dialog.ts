import { Component, ElementRef, afterRenderEffect, inject, viewChild } from '@angular/core';
import { Editor } from '../editor/editor';
import { EditorForms } from '../editor-forms/editor-forms';

@Component({
  selector: 'dialog[app-editor-dialog]',
  imports: [EditorForms],
  templateUrl: './editor-dialog.html',
  styleUrl: './editor-dialog.scss',
  host: { '(close)': 'editor.close()' },
})
export class EditorDialog {
  protected readonly editor = inject(Editor);
  protected readonly forms = viewChild('forms');

  constructor() {
    const dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      if (this.editor.request() && this.forms()) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }
}
