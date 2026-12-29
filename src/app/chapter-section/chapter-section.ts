import { Component, computed, inject, input } from '@angular/core';
import { Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { describeSpan } from '../life-chapters/functions';
import { Chapter } from '../life-chapters/models';
import { PlaceFacts } from '../place-facts/place-facts';
import { soughtPlaceOf } from '../place-links/functions';
import { PlaceLinks } from '../place-links/place-links';
import { TimeEntry } from '../time-entry/time-entry';
import { TreeStore } from '../tree-store/tree-store';
import { EventTexts } from '../world-events/event-texts';
import { listEntries } from './functions';

@Component({
  selector: 'section[app-chapter-section]',
  imports: [PlaceFacts, PlaceLinks, TimeEntry, Translate],
  templateUrl: './chapter-section.html',
  styleUrl: './chapter-section.scss',
})
export class ChapterSection {
  readonly chapter = input.required<Chapter>();
  readonly person = input.required<Person>();

  readonly #store = inject(TreeStore);
  readonly #texts = inject(EventTexts);

  protected readonly name = computed(() => this.person().givenName || this.person().name);
  protected readonly resident = computed(() => ({
    name: this.name(),
    birthYear: this.person().birth?.date?.year,
  }));
  protected readonly title = computed(() => {
    const { place, isReturn } = this.chapter();
    if (!place) return translate('chapterSection.placeNotKnown');
    return isReturn ? translate('chapterSection.backIn', { place: place.name }) : place.name;
  });
  protected readonly years = computed(() => {
    const { span } = this.chapter();
    return span ? describeSpan(span) : '';
  });
  protected readonly known = computed(() => {
    const { place, facts, span, isReturn } = this.chapter();
    return place && facts && span && !isReturn ? { name: place.name, facts, span } : undefined;
  });
  protected readonly entries = computed(() => {
    const tree = this.#store.tree();
    return tree ? listEntries(tree, this.person(), this.chapter(), this.#texts.all()) : [];
  });
  protected readonly sought = computed(() =>
    this.chapter().isReturn ? undefined : soughtPlaceOf(this.chapter()),
  );
}
