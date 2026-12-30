import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { EditorActions } from '../editor-actions/editor-actions';
import { Editor } from '../editor/editor';
import { partnershipsOf } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { AssociateRole } from '../family-tree/types';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PersonFields } from '../person-fields/person-fields';
import { RelativePicker } from '../relative-picker/relative-picker';
import { TreeDocument } from '../tree-document/tree-document';
import { emptyPerson } from '../tree-editing/constants';
import { addRelative, canBeRelative, linkRelative, newPersonId } from '../tree-editing/functions';
import { RelativeLink } from '../tree-editing/models';
import { Relation } from '../tree-editing/types';
import { TreeStore } from '../tree-store/tree-store';
import { associateRoleNames } from './constants';
import { familiesWithoutPartner, namesOfChildren, suggestDraft, titleFor } from './functions';

const newFamily = 'new';

@Component({
  selector: 'form[app-relative-form]',
  imports: [EditorActions, FormField, PersonFields, RelativePicker, Translate],
  templateUrl: './relative-form.html',
  styleUrl: './relative-form.scss',
  host: { class: 'editor-form', novalidate: '', '(submit)': 'save($event)' },
})
export class RelativeForm {
  readonly personId = input.required<string>();
  readonly relation = input.required<Relation>();
  readonly familyId = input<string>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #store = inject(TreeStore);

  readonly #person = computed(() => this.#document.tree()?.people.get(this.personId()));

  protected readonly title = computed(() => {
    const person = this.#person();
    return person ? titleFor(person, this.relation()) : '';
  });
  protected readonly families = computed(() => {
    const [tree, person] = [this.#document.tree(), this.#person()];
    if (!tree || !person || this.relation() !== 'child') return [];
    return [
      ...partnershipsOf(tree, person).map(({ family, partner }) => ({
        id: family.id,
        label: partner?.name ?? translate('common.notKnown'),
      })),
      { id: newFamily, label: translate('relativeForm.someoneElse') },
    ];
  });
  protected readonly loneChildren = computed(() => {
    const [tree, person] = [this.#document.tree(), this.#person()];
    if (!tree || !person || this.relation() !== 'partner') return '';
    return namesOfChildren(tree, familiesWithoutPartner(tree, person)[0]);
  });

  readonly #link = linkedSignal(() => ({
    familyId: this.familyId() ?? this.#person()?.partnerFamilyIds[0] ?? newFamily,
    isParentToo: true,
    role: 'godparent' as AssociateRole,
  }));
  protected readonly link = form(this.#link);

  readonly #draft = linkedSignal(() => {
    const [tree, person] = [this.#document.tree(), this.#person()];
    return tree && person
      ? suggestDraft(tree, person, this.relation(), this.#link().familyId)
      : emptyPerson;
  });
  protected readonly fields = form(this.#draft);

  protected readonly roles = associateRoleNames;
  protected readonly picksExisting = signal(false);
  protected readonly candidates = computed(() => {
    const [tree, person] = [this.#document.tree(), this.#person()];
    if (!tree || !person) return [];
    return [...tree.people.values()].filter(canBeRelative(tree, person, this.relation()));
  });
  protected readonly canRepeat = computed(() =>
    ['child', 'sibling', 'associate'].includes(this.relation()),
  );
  protected readonly isBlank = computed(() => {
    const { givenName, surname, birthDate, birthPlace } = this.#draft();
    return ![givenName, surname, birthDate, birthPlace].some((value) => value.trim());
  });

  protected save(event: Event): void {
    event.preventDefault();
    if (this.picksExisting() || this.isBlank()) return;
    this.#finish(this.#add());
  }

  protected saveAndRepeat(): void {
    const { surname, birthPlace } = this.#draft();
    const id = this.#add();
    const familyId = this.#document.tree()?.people.get(id)?.parentFamilyIds[0] ?? newFamily;
    this.#link.update((link) => ({ ...link, familyId }));
    this.fields().value.set({ ...emptyPerson, surname, birthPlace });
    this.#editor.trackTyping(false);
  }

  protected pick(relative: Person): void {
    this.#document.edit(
      translate('relativeForm.isNowConnected', { relative: relative.name }),
      (records) => linkRelative(records, this.#describeLink(), relative.id),
    );
    this.#finish(relative.id);
  }

  // A godparent is seldom part of the family that is on the screen, so the view stays.
  #finish(id: string): void {
    this.#editor.close();
    if (this.relation() !== 'associate') this.#store.show(id);
  }

  #add(): string {
    const [draft, link] = [this.#draft(), this.#describeLink()];
    const id = newPersonId(this.#document.records());
    this.#document.edit(
      translate('relativeForm.added', {
        person: draft.givenName.trim() || translate('relativeForm.aPerson'),
      }),
      (records) => addRelative(records, link, draft),
    );
    return id;
  }

  #describeLink(): RelativeLink {
    const { familyId, isParentToo, role } = this.#link();
    const [tree, person, relation] = [this.#document.tree(), this.#person(), this.relation()];
    const families: Readonly<Record<Relation, string | undefined>> = {
      father: this.familyId() ?? person?.parentFamilyIds[0],
      mother: this.familyId() ?? person?.parentFamilyIds[0],
      sibling: person?.parentFamilyIds[0],
      child: familyId === newFamily ? undefined : familyId,
      associate: undefined,
      partner:
        tree && person && isParentToo ? familiesWithoutPartner(tree, person)[0]?.id : undefined,
    };
    return { personId: this.personId(), relation, familyId: families[relation], role };
  }
}
