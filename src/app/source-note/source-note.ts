import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { MsrLibraryBooksIconComponent } from '@captains-chest/material-symbols-rounded-icons/library-books';
import { MsrOpenInNewIconComponent } from '@captains-chest/material-symbols-rounded-icons/open-in-new';
import { Citation } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { describeUrl } from '../rich-text/functions';
import { RichText } from '../rich-text/rich-text';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'details[app-source-note]',
  imports: [
    MsrChevronRightIconComponent,
    MsrLibraryBooksIconComponent,
    MsrOpenInNewIconComponent,
    RichText,
    RouterLink,
    Translate,
  ],
  templateUrl: './source-note.html',
  styleUrl: './source-note.scss',
})
export class SourceNote {
  readonly citation = input.required<Citation>();

  readonly #store = inject(TreeStore);

  protected readonly sourcesLink = computed(() => this.#store.linkTo('sources'));
  protected readonly site = computed(() => describeUrl(this.citation().link));
  protected readonly origin = computed(() => {
    const { publisher, isCopiedFromTree } = this.citation();
    return isCopiedFromTree ? translate('sourceNote.anotherFamilyTreeNotRecord') : publisher;
  });
}
