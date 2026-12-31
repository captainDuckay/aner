import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { EditorActions } from '../editor-actions/editor-actions';
import { Editor } from '../editor/editor';
import { Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { listMergeCandidates, mergePeople } from '../person-merging/functions';
import { RelativePicker } from '../relative-picker/relative-picker';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeStore } from '../tree-store/tree-store';
import { contrast } from './functions';

@Component({
  selector: 'form[app-merge-form]',
  imports: [EditorActions, FormField, RelativePicker, Translate],
  templateUrl: './merge-form.html',
  styleUrl: './merge-form.scss',
  host: { class: 'editor-form', novalidate: '', '(submit)': 'save($event)' },
})
export class MergeForm {
  readonly personId = input.required<string>();
  readonly otherId = input<string>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #store = inject(TreeStore);

  protected readonly person = computed(() => this.#document.tree()?.people.get(this.personId()));
  readonly #chosenId = linkedSignal(() => this.otherId());
  readonly #other = computed(() => this.#document.tree()?.people.get(this.#chosenId() ?? ''));

  protected readonly candidates = computed(() => {
    const [tree, person] = [this.#document.tree(), this.person()];
    return tree && person ? listMergeCandidates(tree, person) : [];
  });
  protected readonly people = computed(() => {
    const [person, other] = [this.person(), this.#other()];
    return person && other ? ([person, other] as const) : undefined;
  });
  protected readonly rows = computed(() => {
    const [tree, people] = [this.#document.tree(), this.people()];
    return tree && people ? contrast(tree, people) : [];
  });

  readonly #choice = linkedSignal(() => ({ keptId: this.personId() }));
  protected readonly choice = form(this.#choice);

  protected pick({ id }: Person): void {
    this.#chosenId.set(id);
  }

  protected save(event: Event): void {
    event.preventDefault();
    const people = this.people();
    const kept = people?.find(({ id }) => id === this.#choice().keptId);
    const removed = people?.find((person) => person !== kept);
    if (!kept || !removed) return;
    this.#editor.close();
    if (this.#store.centre()?.id === removed.id) this.#store.select(kept);
    this.#document.edit(translate('mergeForm.isNowOnePerson', { person: kept.name }), (records) =>
      mergePeople(records, kept.id, removed.id),
    );
  }
}
