import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrAccountTreeIconComponent } from '@captains-chest/material-symbols-rounded-icons/account-tree';
import { MsrAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/add';
import { MsrEditIconComponent } from '@captains-chest/material-symbols-rounded-icons/edit';
import { MsrFamilyHistoryIconComponent } from '@captains-chest/material-symbols-rounded-icons/family-history';
import { MsrHistoryEduIconComponent } from '@captains-chest/material-symbols-rounded-icons/history-edu';
import { MsrHubIconComponent } from '@captains-chest/material-symbols-rounded-icons/hub';
import { MsrLocationOnIconComponent } from '@captains-chest/material-symbols-rounded-icons/location-on';
import { AddRelatives } from '../add-relatives/add-relatives';
import { Editor } from '../editor/editor';
import { EventEntry } from '../event-entry/event-entry';
import { EvidenceMark } from '../evidence-mark/evidence-mark';
import { partnershipsOf } from '../family-tree/functions';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { LifeMoment } from '../life-moment/life-moment';
import { listMoments, tellLife } from '../life-story/functions';
import { PersonPhotos } from '../person-photos/person-photos';
import { Photo } from '../photo/photo';
import { Photos } from '../photos/photos';
import { RelationPath } from '../relation-path/relation-path';
import { Relatives } from '../relatives/relatives';
import { RichText } from '../rich-text/rich-text';
import { SearchEntry } from '../search-entry/search-entry';
import { SourceNote } from '../source-note/source-note';
import { newNoteIndex, newSearchIndex } from '../tree-editing/constants';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-person-profile',
  imports: [
    AddRelatives,
    EventEntry,
    EvidenceMark,
    LifeMoment,
    MsrAccountTreeIconComponent,
    MsrAddIconComponent,
    MsrEditIconComponent,
    MsrFamilyHistoryIconComponent,
    MsrHistoryEduIconComponent,
    MsrHubIconComponent,
    MsrLocationOnIconComponent,
    PersonPhotos,
    Photo,
    RelationPath,
    Relatives,
    RichText,
    RouterLink,
    SearchEntry,
    SourceNote,
    Translate,
  ],
  templateUrl: './person-profile.html',
  styleUrl: './person-profile.scss',
})
export class PersonProfile {
  protected readonly store = inject(TreeStore);
  protected readonly editor = inject(Editor);
  protected readonly newNoteIndex = newNoteIndex;
  protected readonly newSearchIndex = newSearchIndex;
  protected readonly person = this.store.centre;
  readonly #personId = computed(() => this.person()?.id);
  protected readonly openPhotoKey = linkedSignal<string | undefined, string | undefined>({
    source: this.#personId,
    computation: () => undefined,
  });
  protected readonly portrait = computed(() => {
    const person = this.person();
    return person && this.#photos.portraitOf(person);
  });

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
    source: this.#personId,
    computation: () => false,
  });
  protected readonly hasOthers = computed(() => (this.store.tree()?.people.size ?? 0) > 1);
  protected readonly isStart = computed(() => this.person()?.id === this.store.startPerson()?.id);
  protected readonly couples = computed(() => {
    const [tree, person] = [this.store.tree(), this.person()];
    if (!tree || !person) return [];
    return partnershipsOf(tree, person)
      .filter(({ family }) => family.notes.length + family.references.length > 0)
      .map(({ family, partner }) => ({
        family,
        title: partner
          ? translate('personProfile.aboutAnd', {
              person: person.givenName,
              partner: partner.givenName,
            })
          : translate('common.aboutFamily'),
      }));
  });
  protected readonly links = computed(() => ({
    ancestors: this.store.linkTo('ancestors', this.person()),
    fan: this.store.linkTo('fan', this.person()),
    hourglass: this.store.linkTo('hourglass', this.person()),
    places: this.store.linkTo('places'),
    times: this.store.linkTo('times', this.person()),
  }));
  protected readonly hasPlaces = computed(
    () => this.person()?.events.some(({ place }) => place) ?? false,
  );

  protected readonly hasHistory = computed(
    () =>
      this.person()?.events.some(({ place, date }) => place && date?.era !== 'galactic') ?? false,
  );

  readonly #photos = inject(Photos);

  protected addEvent(personId: string): void {
    this.editor.open({ kind: 'event', personId, ownerId: personId, index: undefined });
  }
}
