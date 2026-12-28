import { Component, ElementRef, afterRenderEffect, inject } from '@angular/core';
import { Editor } from '../editor/editor';
import { EventForm } from '../event-form/event-form';
import { NoteForm } from '../note-form/note-form';
import { PersonForm } from '../person-form/person-form';
import { RelativeForm } from '../relative-form/relative-form';
import { TitleForm } from '../title-form/title-form';

@Component({
  selector: 'dialog[app-editor-dialog]',
  imports: [EventForm, NoteForm, PersonForm, RelativeForm, TitleForm],
  templateUrl: './editor-dialog.html',
  styleUrl: './editor-dialog.scss',
  host: { '(close)': 'editor.close()' },
})
export class EditorDialog {
  protected readonly editor = inject(Editor);

  constructor() {
    const dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      if (this.editor.request()) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }
}
