import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { EditorActions } from '../editor-actions/editor-actions';
import { Editor } from '../editor/editor';
import { nameKindLabels } from '../family-tree/constants';
import { NameKind } from '../family-tree/types';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { readNameDraft, saveName } from '../name-editing/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { removeChildAt } from '../tree-editing/functions';

@Component({
  selector: 'form[app-name-form]',
  imports: [EditorActions, FormField, Translate],
  templateUrl: './name-form.html',
  styleUrl: './name-form.scss',
  host: { class: 'editor-form', novalidate: '', '(submit)': 'save($event)' },
})
export class NameForm {
  readonly personId = input.required<string>();
  readonly index = input.required<number | undefined>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #original = computed(() =>
    readNameDraft(this.#document.records(), this.personId(), this.index()),
  );
  readonly #draft = linkedSignal(() => this.#original());

  protected readonly fields = form(this.#draft);
  protected readonly kinds = (Object.keys(nameKindLabels) as NameKind[]).map((value) => ({
    value,
    label: nameKindLabels[value],
  }));
  protected readonly isNew = computed(() => this.index() === undefined);
  protected readonly isBlank = computed(() => !this.#fullName());
  protected readonly removeLabel = computed(() =>
    this.isNew() ? '' : translate('nameForm.removeName'),
  );
  readonly #fullName = computed(() => {
    const { givenName, surname } = this.#draft();
    return `${givenName.trim()} ${surname.trim()}`.trim();
  });

  protected save(event: Event): void {
    event.preventDefault();
    const draft = this.#draft();
    this.#document.edit(translate('nameForm.saved', { name: this.#fullName() }), (records) =>
      saveName(records, this.personId(), this.index(), draft),
    );
    this.#editor.close();
  }

  protected remove(): void {
    const index = this.index();
    if (index === undefined) return;
    const { givenName, surname } = this.#original();
    const name = `${givenName} ${surname}`.trim();
    this.#document.edit(translate('nameForm.removed', { name }), (records) =>
      removeChildAt(records, this.personId(), index),
    );
    this.#editor.close();
  }
}
