import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrEditIconComponent } from '@captains-chest/material-symbols-rounded-icons/edit';
import { Editor } from '../editor/editor';
import { LifeEvent } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { RichText } from '../rich-text/rich-text';
import { SourceNote } from '../source-note/source-note';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'li[app-event-entry]',
  imports: [MsrEditIconComponent, RichText, RouterLink, SourceNote, Translate],
  templateUrl: './event-entry.html',
  styleUrl: './event-entry.scss',
})
export class EventEntry {
  readonly event = input.required<LifeEvent>();
  readonly personId = input.required<string>();
  readonly age = input('');

  readonly #editor = inject(Editor);
  readonly #store = inject(TreeStore);

  protected readonly partner = computed(() => {
    const partner = this.#store.tree()?.people.get(this.event().partnerId ?? '');
    return partner && { name: partner.name, link: this.#store.linkTo('person', partner) };
  });
  protected readonly facts = computed(() => {
    const { place, address, age: recordedAge, cause } = this.event();
    const hasRecordedAge = recordedAge && recordedAge !== '0';
    const [, roundedAge] = /^About (.+)$/.exec(recordedAge) ?? [];
    const writtenAge = roundedAge ? translate('eventEntry.about', { roundedAge }) : recordedAge;
    const age = hasRecordedAge ? writtenAge : this.age();
    return [
      place,
      address,
      age ? translate('eventEntry.age', { age }) : '',
      cause ? translate('eventEntry.cause', { cause }) : '',
    ].filter(Boolean);
  });

  protected edit(): void {
    const { ownerId, index } = this.event();
    this.#editor.open({ kind: 'event', personId: this.personId(), ownerId, index });
  }
}
