import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { EditorActions } from '../editor-actions/editor-actions';
import { Editor } from '../editor/editor';
import { TreeDocument } from '../tree-document/tree-document';
import { removeChildAt, saveNote } from '../tree-editing/functions';

@Component({
  selector: 'form[app-note-form]',
  imports: [EditorActions, FormField],
  templateUrl: './note-form.html',
  styleUrl: './note-form.scss',
  host: { class: 'editor-form', novalidate: '', '(submit)': 'save($event)' },
})
export class NoteForm {
  readonly ownerId = input.required<string>();
  readonly index = input.required<number>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #draft = linkedSignal(() => {
    const tree = this.#document.tree();
    const owner = tree?.people.get(this.ownerId()) ?? tree?.families.get(this.ownerId());
    return { text: owner?.notes.find(({ index }) => index === this.index())?.text ?? '' };
  });

  protected readonly fields = form(this.#draft);
  protected readonly isNew = computed(() => this.index() < 0);

  protected save(event: Event): void {
    event.preventDefault();
    this.#document.edit('Saved the note', (records) =>
      saveNote(records, this.ownerId(), this.index(), this.#draft().text),
    );
    this.#editor.close();
  }

  protected remove(): void {
    this.#document.edit('Removed the note', (records) =>
      removeChildAt(records, this.ownerId(), this.index()),
    );
    this.#editor.close();
  }
}
