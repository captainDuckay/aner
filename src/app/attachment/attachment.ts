import { Component, computed, inject, input, linkedSignal, resource } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MsrDeleteIconComponent } from '@captains-chest/material-symbols-rounded-icons/delete';
import { MsrDescriptionIconComponent } from '@captains-chest/material-symbols-rounded-icons/description';
import { MsrDownloadIconComponent } from '@captains-chest/material-symbols-rounded-icons/download';
import { MsrGraphicEqIconComponent } from '@captains-chest/material-symbols-rounded-icons/graphic-eq';
import { Media } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { captionPhoto, removePhoto } from '../photo-editing/functions';
import { baseNameOf, isRecording } from '../photos/functions';
import { Photos } from '../photos/photos';
import { TreeDocument } from '../tree-document/tree-document';

@Component({
  selector: 'li[app-attachment]',
  imports: [
    FormField,
    MsrDeleteIconComponent,
    MsrDescriptionIconComponent,
    MsrDownloadIconComponent,
    MsrGraphicEqIconComponent,
    Translate,
  ],
  templateUrl: './attachment.html',
  styleUrl: './attachment.scss',
})
export class Attachment {
  readonly media = input.required<Media>();

  readonly #document = inject(TreeDocument);
  readonly #photos = inject(Photos);

  protected readonly fileName = computed(() => baseNameOf(this.media().file));
  protected readonly name = computed(() => this.media().title || this.fileName());
  protected readonly isRecording = computed(() => isRecording(this.media()));
  protected readonly address = resource({
    params: () => ({ file: this.media().file }),
    loader: ({ params }) => this.#photos.addressOf(params),
  });
  protected readonly draft = linkedSignal(() => ({ name: this.name() }));
  protected readonly fields = form(this.draft);

  protected saveName(event?: Event): void {
    event?.preventDefault();
    const [{ ownerId, index }, name] = [this.media(), this.draft().name.trim()];
    if (index === undefined || name === this.name()) return;
    this.#document.edit(translate('attachment.savedName'), (records) =>
      captionPhoto(records, ownerId, index, name),
    );
  }

  protected remove(): void {
    const { ownerId, index } = this.media();
    if (index === undefined) return;
    this.#document.edit(translate('attachment.removed', { name: this.name() }), (records) =>
      removePhoto(records, ownerId, index),
    );
  }
}
