import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrVisibilityOffIconComponent } from '@captains-chest/material-symbols-rounded-icons/visibility-off';
import { ArchiveLinks } from '../archive-links/archive-links';
import { countryOfPerson } from '../archives/functions';
import { Editor } from '../editor/editor';
import { NextStep } from '../next-steps/models';
import { nameOfStep } from '../next-steps/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { dismissStep } from '../tree-editing/functions';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'li[app-step-entry]',
  imports: [ArchiveLinks, MsrVisibilityOffIconComponent, RouterLink],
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
    if (missingParent) return `Add ${missingParent}`;
    return kind === 'dates' ? 'Add the date' : 'Add a source';
  });
  protected readonly hasAction = computed(() => this.step().kind !== 'conflict');

  protected act(): void {
    const { kind, person, missingParent } = this.step();
    if (missingParent) {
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

  protected dismiss(): void {
    const step = this.step();
    this.#document.edit('Hidden', (records) =>
      dismissStep(records, step.person.id, nameOfStep(step)),
    );
  }
}
