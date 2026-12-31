import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MsrAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/add';
import { ReferenceFields } from '../reference-fields/reference-fields';
import { DateField } from '../date-field/date-field';
import { EditorActions } from '../editor-actions/editor-actions';
import { Editor } from '../editor/editor';
import { eventLabels } from '../family-tree/constants';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PlaceField } from '../place-field/place-field';
import { TreeDocument } from '../tree-document/tree-document';
import { customEventTag, emptyEvent, newReferenceIndex } from '../tree-editing/constants';
import { takeKnownCopies } from '../source-copies/functions';
import { readEventDraft, removeChildAt, saveEvent } from '../tree-editing/functions';
import { ReferenceDraft, EventDraft } from '../tree-editing/models';
import {
  applyChoice,
  chooseTag,
  detailLabelOf,
  joinChoice,
  listEventChoices,
  splitChoice,
} from './functions';

const blankReference: ReferenceDraft = { index: newReferenceIndex, title: '', page: '' };

const nameSource = (reference: ReferenceDraft): ReferenceDraft =>
  !reference.title.trim() && reference.page.trim()
    ? { ...reference, title: translate('common.untitledSource') }
    : reference;

@Component({
  selector: 'form[app-event-form]',
  imports: [
    ReferenceFields,
    DateField,
    EditorActions,
    FormField,
    MsrAddIconComponent,
    PlaceField,
    Translate,
  ],
  templateUrl: './event-form.html',
  styleUrl: './event-form.scss',
  host: { class: 'editor-form', novalidate: '', '(submit)': 'save($event)' },
})
export class EventForm {
  readonly personId = input.required<string>();
  readonly ownerId = input.required<string>();
  readonly index = input.required<number | undefined>();
  readonly tag = input<string>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);

  protected readonly isNew = computed(() => this.index() === undefined);
  protected readonly removeLabel = computed(() =>
    this.isNew() ? '' : translate('eventForm.removeEvent'),
  );
  readonly #original = computed<EventDraft>(() => {
    const index = this.index();
    const stored =
      index === undefined
        ? undefined
        : readEventDraft(this.#document.records(), this.ownerId(), index);
    return (
      stored ?? {
        ...emptyEvent,
        tag: this.tag() ?? emptyEvent.tag,
        references: [blankReference],
      }
    );
  });
  readonly #draft = linkedSignal(() => {
    const { tag: _, references, ...facts } = this.#original();
    const choice = joinChoice(this.ownerId(), chooseTag(this.#original()));
    return { ...facts, choice, references: [...references] };
  });
  protected readonly fields = form(this.#draft);

  protected readonly choices = computed(() => {
    const tree = this.#document.tree();
    const person = tree?.people.get(this.personId());
    if (!tree || !person) return [];
    const currentTag = this.isNew() ? undefined : chooseTag(this.#original());
    return listEventChoices(tree, person, this.ownerId(), currentTag);
  });
  readonly #chosenTag = computed(() => splitChoice(this.#draft().choice).tag);
  protected readonly isCustom = computed(() => this.#chosenTag() === customEventTag);
  protected readonly detailLabel = computed(() =>
    detailLabelOf(this.#chosenTag(), this.#original().detail),
  );

  protected addReference(): void {
    this.fields.references().value.update((references) => [...references, blankReference]);
  }

  protected removeReference(position: number): void {
    this.fields
      .references()
      .value.update((references) => references.filter((_, index) => index !== position));
  }

  protected save(event: Event): void {
    event.preventDefault();
    const { choice, references, ...facts } = this.#draft();
    const { ownerId, tag } = splitChoice(choice);
    const draft = applyChoice({ ...facts, tag, references: references.map(nameSource) }, tag);
    const label = draft.customLabel.trim() || translate(eventLabels[draft.tag]);
    this.#document.edit(translate('eventForm.saved', { label: label.toLowerCase() }), (records) =>
      takeKnownCopies(saveEvent(records, ownerId, this.index(), draft), ownerId),
    );
    this.#editor.close();
  }

  protected remove(): void {
    const index = this.index();
    if (index === undefined) return;
    const label = translate(eventLabels[this.#original().tag] ?? 'common.event');
    this.#document.edit(translate('eventForm.removed', { label: label.toLowerCase() }), (records) =>
      removeChildAt(records, this.ownerId(), index),
    );
    this.#editor.close();
  }
}
