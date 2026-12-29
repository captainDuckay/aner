import { Component, inject, linkedSignal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { EditorActions } from '../editor-actions/editor-actions';
import { Editor } from '../editor/editor';
import { Translate } from '../language/translate';
import { TreeDocument } from '../tree-document/tree-document';

@Component({
  selector: 'form[app-title-form]',
  imports: [EditorActions, FormField, Translate],
  templateUrl: './title-form.html',
  styleUrl: './title-form.scss',
  host: { class: 'editor-form', novalidate: '', '(submit)': 'save($event)' },
})
export class TitleForm {
  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #draft = linkedSignal(() => ({ title: this.#document.entry()?.title ?? '' }));

  protected readonly fields = form(this.#draft);

  protected save(event: Event): void {
    event.preventDefault();
    this.#document.rename(this.#draft().title.trim());
    this.#editor.close();
  }
}
