import { Component, computed, input } from '@angular/core';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { Citation } from '../family-tree/models';
import { translate } from '../language/functions';
import { RichText } from '../rich-text/rich-text';

@Component({
  selector: 'details[app-source-note]',
  imports: [MsrChevronRightIconComponent, RichText],
  templateUrl: './source-note.html',
  styleUrl: './source-note.scss',
})
export class SourceNote {
  readonly citation = input.required<Citation>();

  protected readonly origin = computed(() => {
    const { publisher, isCopiedFromTree } = this.citation();
    return isCopiedFromTree ? translate('sourceNote.anotherFamilyTreeNotRecord') : publisher;
  });
}
