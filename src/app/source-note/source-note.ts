import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { Citation } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { RichText } from '../rich-text/rich-text';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'details[app-source-note]',
  imports: [MsrChevronRightIconComponent, RichText, RouterLink, Translate],
  templateUrl: './source-note.html',
  styleUrl: './source-note.scss',
})
export class SourceNote {
  readonly citation = input.required<Citation>();

  readonly #store = inject(TreeStore);

  protected readonly sourcesLink = computed(() => this.#store.linkTo('sources'));
  protected readonly origin = computed(() => {
    const { publisher, isCopiedFromTree } = this.citation();
    return isCopiedFromTree ? translate('sourceNote.anotherFamilyTreeNotRecord') : publisher;
  });
}
