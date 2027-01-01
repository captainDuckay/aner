import { Component, computed, inject, input, output, resource } from '@angular/core';
import { MsrDeleteIconComponent } from '@captains-chest/material-symbols-rounded-icons/delete';
import { MsrDescriptionIconComponent } from '@captains-chest/material-symbols-rounded-icons/description';
import { MsrDownloadIconComponent } from '@captains-chest/material-symbols-rounded-icons/download';
import { MsrDraftIconComponent } from '@captains-chest/material-symbols-rounded-icons/draft';
import { describeLongDay } from '../additions/functions';
import { Editor } from '../editor/editor';
import { Reference, SourceCopy } from '../family-tree/models';
import { joinInWords, translate } from '../language/functions';
import { Translate } from '../language/translate';
import { Photo } from '../photo/photo';
import { baseNameOf, canBeViewed, isOnline, isPicture } from '../photos/functions';
import { Photos } from '../photos/photos';
import { removeCopy } from '../source-copies/functions';
import { TreeDocument } from '../tree-document/tree-document';

@Component({
  selector: 'li[app-source-copy]',
  imports: [
    MsrDeleteIconComponent,
    MsrDescriptionIconComponent,
    MsrDownloadIconComponent,
    MsrDraftIconComponent,
    Photo,
    Translate,
  ],
  templateUrl: './source-copy.html',
  styleUrl: './source-copy.scss',
})
export class SourceCopyEntry {
  readonly copy = input.required<SourceCopy>();
  readonly reference = input.required<Reference>();
  readonly open = output();

  protected readonly editor = inject(Editor);
  readonly #document = inject(TreeDocument);
  readonly #photos = inject(Photos);

  protected readonly fileName = computed(() => baseNameOf(this.copy().file));
  protected readonly name = computed(() => this.copy().title || this.fileName());
  protected readonly isHere = computed(() => this.#photos.stored().has(this.copy().file));
  protected readonly isPicture = computed(() => isPicture(this.copy()));
  protected readonly canBeViewed = computed(() => canBeViewed(this.copy()));
  protected readonly highlighted = computed(() => {
    const pages = [...new Set(this.copy().highlights.map(({ page }) => page))];
    if (pages.length === 0) return '';
    return this.isPicture()
      ? translate('sourceCopy.highlighted')
      : translate('sourceCopy.highlightedOnPage', { page: joinInWords(pages.map(String)) });
  });
  protected readonly url = computed(() => (isOnline(this.copy().file) ? this.copy().file : ''));
  protected readonly day = computed(() => {
    const { addedOn } = this.copy();
    return addedOn ? describeLongDay(addedOn) : '';
  });
  protected readonly address = resource({
    params: () => (this.isHere() ? { file: this.copy().file } : undefined),
    loader: ({ params }) => this.#photos.addressOf(params),
  });

  protected remove(position: number): void {
    this.#document.edit(translate('attachment.removed', { name: this.name() }), (records) =>
      removeCopy(records, this.reference(), position),
    );
  }
}
