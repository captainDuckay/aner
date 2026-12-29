import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { EditorActions } from '../editor-actions/editor-actions';
import { Editor } from '../editor/editor';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import {
  findTwins,
  readSourceDraft,
  removeUnusedSources,
  saveSource,
} from '../source-editing/functions';
import { findUnusedSources } from '../sources/functions';
import { TreeDocument } from '../tree-document/tree-document';

@Component({
  selector: 'form[app-source-form]',
  imports: [EditorActions, FormField, Translate],
  templateUrl: './source-form.html',
  styleUrl: './source-form.scss',
  host: { class: 'editor-form', novalidate: '', '(submit)': 'save($event)' },
})
export class SourceForm {
  readonly sourceId = input.required<string>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #draft = linkedSignal(() => readSourceDraft(this.#document.records(), this.sourceId()));

  protected readonly fields = form(this.#draft);
  protected readonly joinsAnother = computed(
    () => findTwins(this.#document.records(), this.sourceId(), this.#draft()).length > 0,
  );
  protected readonly removeLabel = computed(() =>
    findUnusedSources(this.#document.records()).some(({ id }) => id === this.sourceId())
      ? translate('common.remove')
      : '',
  );

  protected save(event: Event): void {
    event.preventDefault();
    const description = this.joinsAnother() ? 'sourceForm.merged' : 'sourceForm.saved';
    this.#document.edit(translate(description), (records) =>
      saveSource(records, this.sourceId(), this.#draft()),
    );
    this.#editor.close();
  }

  protected remove(): void {
    this.#document.edit(translate('sourceForm.removed'), (records) =>
      removeUnusedSources(records, this.sourceId()),
    );
    this.#editor.close();
  }
}
