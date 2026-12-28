import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrAccountTreeIconComponent } from '@captains-chest/material-symbols-rounded-icons/account-tree';
import { MsrAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/add';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { MsrFamilyHistoryIconComponent } from '@captains-chest/material-symbols-rounded-icons/family-history';
import { MsrEditIconComponent } from '@captains-chest/material-symbols-rounded-icons/edit';
import { MsrHubIconComponent } from '@captains-chest/material-symbols-rounded-icons/hub';
import { AddRelatives } from '../add-relatives/add-relatives';
import { Editor } from '../editor/editor';
import { EventEntry } from '../event-entry/event-entry';
import { EvidenceMark } from '../evidence-mark/evidence-mark';
import { partnershipsOf } from '../family-tree/functions';
import { lineOfDescent } from '../kinship/functions';
import { LifeMoment } from '../life-moment/life-moment';
import { listMoments, tellLife } from '../life-story/functions';
import { Relatives } from '../relatives/relatives';
import { RichText } from '../rich-text/rich-text';
import { SourceNote } from '../source-note/source-note';
import { newNoteIndex } from '../tree-editing/constants';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-person-profile',
  imports: [
    AddRelatives,
    EventEntry,
    EvidenceMark,
    LifeMoment,
    MsrAddIconComponent,
    MsrEditIconComponent,
    MsrAccountTreeIconComponent,
    MsrChevronRightIconComponent,
    MsrFamilyHistoryIconComponent,
    MsrHubIconComponent,
    Relatives,
    RichText,
    RouterLink,
    SourceNote,
  ],
  templateUrl: './person-profile.html',
  styleUrl: './person-profile.scss',
})
export class PersonProfile {
  protected readonly store = inject(TreeStore);
  protected readonly editor = inject(Editor);
  protected readonly newNoteIndex = newNoteIndex;
  protected readonly person = this.store.focus;

  protected readonly relation = computed(() => {
    const person = this.person();
    return person ? this.store.relationOf()(person) : '';
  });
  protected readonly story = computed(() => {
    const [tree, person] = [this.store.tree(), this.person()];
    return tree && person ? tellLife(tree, person) : '';
  });
  readonly #moments = computed(() => {
    const [tree, person] = [this.store.tree(), this.person()];
    return tree && person ? listMoments(tree, person) : [];
  });
  protected readonly hasFamilyMoments = computed(() =>
    this.#moments().some(({ relative }) => relative),
  );
  protected readonly showsFamily = signal(true);
  protected readonly moments = computed(() =>
    this.showsFamily() ? this.#moments() : this.#moments().filter(({ relative }) => !relative),
  );
  protected readonly isConnecting = linkedSignal({
    source: () => this.person()?.id,
    computation: () => false,
  });
  protected readonly descent = computed(() => {
    const [tree, start, person] = [this.store.tree(), this.store.startPerson(), this.person()];
    if (!tree || !start || !person) return [];
    return lineOfDescent(tree, start, person).map((step) => ({
      person: step,
      link: this.store.linkTo('person', step),
    }));
  });
  protected readonly couples = computed(() => {
    const [tree, person] = [this.store.tree(), this.person()];
    if (!tree || !person) return [];
    return partnershipsOf(tree, person)
      .filter(({ family }) => family.notes.length + family.citations.length > 0)
      .map(({ family, partner }) => ({
        family,
        title: partner ? `About ${person.givenName} and ${partner.givenName}` : 'About the family',
      }));
  });
  protected readonly links = computed(() => ({
    ancestors: this.store.linkTo('ancestors', this.person()),
    fan: this.store.linkTo('fan', this.person()),
    hourglass: this.store.linkTo('hourglass', this.person()),
  }));

  protected addEvent(personId: string): void {
    this.editor.open({ kind: 'event', personId, ownerId: personId, index: undefined });
  }
}
