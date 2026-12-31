import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrPersonIconComponent } from '@captains-chest/material-symbols-rounded-icons/person';
import { MsrPrintIconComponent } from '@captains-chest/material-symbols-rounded-icons/print';
import { ChapterSection } from '../chapter-section/chapter-section';
import { Editor } from '../editor/editor';
import { siteAddress } from '../language/constants';
import { Translate } from '../language/translate';
import { LifeChapters } from '../life-chapters/life-chapters';
import { placePictures } from '../place-pictures/constants';
import { choosePictures } from '../place-pictures/functions';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-time-and-place',
  imports: [ChapterSection, MsrPersonIconComponent, MsrPrintIconComponent, RouterLink, Translate],
  templateUrl: './time-and-place.html',
  styleUrl: './time-and-place.scss',
})
export class TimeAndPlace {
  readonly #store = inject(TreeStore);
  protected readonly lives = inject(LifeChapters);

  // The guide is on aner.app, and not on the sites that people publish.
  protected readonly guideAddress = `${inject(Editor).canEdit ? '' : siteAddress}what-was-it-like-back-then/`;
  protected readonly person = this.#store.centre;
  protected readonly name = computed(() => this.person()?.givenName || this.person()?.name);
  protected readonly profileLink = computed(() => this.#store.linkTo('person', this.person()));
  protected readonly chapters = computed(() => {
    const person = this.person();
    return person && this.lives.of(person);
  });

  protected readonly pictures = computed(() =>
    choosePictures(placePictures, this.chapters() ?? []),
  );

  protected print(): void {
    window.print();
  }
}
