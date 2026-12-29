import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrVisibilityOffIconComponent } from '@captains-chest/material-symbols-rounded-icons/visibility-off';
import { ArchiveLinks } from '../archive-links/archive-links';
import { countryOfPerson } from '../archives/functions';
import { Editor } from '../editor/editor';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { nameOfStep } from '../next-steps/functions';
import { NextStep } from '../next-steps/models';
import { SearchEntry } from '../search-entry/search-entry';
import { TreeDocument } from '../tree-document/tree-document';
import { newSearchIndex } from '../tree-editing/constants';
import { dismissStep } from '../tree-editing/functions';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'li[app-step-entry]',
  imports: [ArchiveLinks, MsrVisibilityOffIconComponent, RouterLink, SearchEntry, Translate],
  templateUrl: './step-entry.html',
  styleUrl: './step-entry.scss',
})
export class StepEntry {
  readonly step = input.required<NextStep>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #store = inject(TreeStore);

  protected readonly country = computed(() => countryOfPerson(this.step().person));
  protected readonly relation = computed(() => this.#store.relationOf()(this.step().person));
  protected readonly profileLink = computed(() => this.#store.linkTo('person', this.step().person));
  protected readonly actionLabel = computed(() => {
    const { kind, missingParent } = this.step();
    if (kind === 'duplicate') return translate('stepEntry.compareAndMerge');
    if (missingParent === 'mother') return translate('common.addMother');
    if (missingParent) return translate('common.addFather');
    return kind === 'dates' ? translate('stepEntry.addDate') : translate('common.addSource');
  });
  protected readonly needsArchive = computed(
    () => !['conflict', 'duplicate'].includes(this.step().kind),
  );
  protected readonly hasAction = computed(() => this.step().kind !== 'conflict');

  protected act(): void {
    const { kind, person, missingParent, otherId } = this.step();
    if (kind === 'duplicate') {
      this.#editor.open({ kind: 'merge', personId: person.id, otherId });
    } else if (missingParent) {
      this.#editor.open({ kind: 'relative', personId: person.id, relation: missingParent });
    } else if (kind === 'dates') {
      this.#editor.open({ kind: 'person', personId: person.id });
    } else {
      const event = person.birth ?? person.events.find(({ ownerId }) => ownerId === person.id);
      this.#editor.open({
        kind: 'event',
        personId: person.id,
        ownerId: person.id,
        index: event?.index,
        tag: 'BIRT',
      });
    }
  }

  protected noteSearch(): void {
    const { person } = this.step();
    this.#editor.open({ kind: 'search', personId: person.id, index: newSearchIndex });
  }

  protected dismiss(): void {
    const step = this.step();
    this.#document.edit(translate('stepEntry.hidden'), (records) =>
      dismissStep(records, step.person.id, nameOfStep(step)),
    );
  }
}
