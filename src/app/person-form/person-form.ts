import { Component, inject, input, linkedSignal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { EditorActions } from '../editor-actions/editor-actions';
import { Editor } from '../editor/editor';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PersonFields } from '../person-fields/person-fields';
import { TreeDocument } from '../tree-document/tree-document';
import { emptyPerson } from '../tree-editing/constants';
import { findRecord, readPersonDraft, removePerson, updatePerson } from '../tree-editing/functions';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'form[app-person-form]',
  imports: [EditorActions, PersonFields, Translate],
  templateUrl: './person-form.html',
  styleUrl: './person-form.scss',
  host: { class: 'editor-form', novalidate: '', '(submit)': 'save($event)' },
})
export class PersonForm {
  readonly personId = input.required<string>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #store = inject(TreeStore);
  readonly #draft = linkedSignal(() => {
    const record = findRecord(this.#document.records(), this.personId());
    return record ? readPersonDraft(record) : emptyPerson;
  });

  protected readonly fields = form(this.#draft);

  protected save(event: Event): void {
    event.preventDefault();
    const draft = this.#draft();
    this.#document.edit(
      translate('personForm.saved', {
        person: draft.givenName || translate('personForm.thePerson'),
      }),
      (records) => updatePerson(records, this.personId(), draft),
    );
    this.#editor.close();
  }

  protected remove(): void {
    const id = this.personId();
    const name =
      this.#document.tree()?.people.get(id)?.name ?? translate('personForm.thePersonInSentence');
    this.#editor.close();
    this.#store.leave(id);
    this.#document.edit(translate('personForm.wasRemovedFromTree', { name }), (records) =>
      removePerson(records, id),
    );
  }
}
