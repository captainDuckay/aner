import { Component, computed, inject, input, model, signal } from '@angular/core';
import { MsrAddPhotoAlternateIconComponent } from '@captains-chest/material-symbols-rounded-icons/add-photo-alternate';
import { MsrDraftIconComponent } from '@captains-chest/material-symbols-rounded-icons/draft';
import { Attachment } from '../attachment/attachment';
import { Editor } from '../editor/editor';
import { Media, Person } from '../family-tree/models';
import { chooseFiles } from '../file-access/functions';
import { FindPhotos } from '../find-photos/find-photos';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PhotoImport } from '../photo-import/photo-import';
import { PhotoViewer } from '../photo-viewer/photo-viewer';
import { Photo } from '../photo/photo';
import { addableTypes, attachableTypes } from '../photos/constants';
import { baseNameOf, canBeKept, isOnline, isPicture } from '../photos/functions';
import { Photos } from '../photos/photos';

@Component({
  selector: 'section[app-person-photos]',
  imports: [
    Attachment,
    FindPhotos,
    MsrAddPhotoAlternateIconComponent,
    MsrDraftIconComponent,
    Photo,
    PhotoViewer,
    Translate,
  ],
  templateUrl: './person-photos.html',
  styleUrl: './person-photos.scss',
  host: {
    '[class.is-over]': 'isOver()',
    '[class.no-print]': 'person().media.length === 0',
    '(document:dragover)': 'onDragOver($event)',
    '(document:dragleave)': 'onDragLeave($event)',
    '(document:drop)': 'onDrop($event)',
  },
})
export class PersonPhotos {
  readonly person = input.required<Person>();
  readonly openKey = model<string>();

  protected readonly editor = inject(Editor);
  readonly #import = inject(PhotoImport);
  readonly #photos = inject(Photos);

  protected readonly isOver = signal(false);
  protected readonly pictures = computed(() =>
    this.person().media.filter((media) => isPicture(media) && this.#isHere(media)),
  );
  protected readonly attachments = computed(() =>
    this.person().media.filter((media) => !isPicture(media) && this.#isHere(media)),
  );
  protected readonly others = computed(() =>
    this.person()
      .media.filter((media) => !this.#isHere(media) && (!isPicture(media) || isOnline(media.file)))
      .map((media) => ({
        media,
        label: media.title || baseNameOf(media.file),
        isLink: isOnline(media.file),
      })),
  );
  protected readonly missing = computed(() => {
    const count = this.person().media.filter(
      (media) => isPicture(media) && !isOnline(media.file) && !this.#isHere(media),
    ).length;
    if (count > 0) {
      return translate('personPhotos.fileMentionsKeptInFolder', {
        missing: translate('counts.morePhotos', { count }),
      });
    }
    const isAnyMissing = this.others().some(({ media, isLink }) => !isLink && canBeKept(media));
    return isAnyMissing ? translate('personPhotos.keptInFolder') : '';
  });

  protected describe({ title }: Media): string {
    return title || translate('common.photoOf', { person: this.person().name });
  }

  protected async choose(): Promise<void> {
    await this.#add(await chooseFiles(addableTypes));
  }

  protected async attach(): Promise<void> {
    await this.#add(await chooseFiles(attachableTypes));
  }

  protected onDragOver(event: DragEvent): void {
    if (!this.editor.canEdit || !event.dataTransfer?.types.includes('Files')) return;
    this.isOver.set(!event.defaultPrevented);
    event.preventDefault();
  }

  protected onDragLeave({ relatedTarget }: DragEvent): void {
    if (!relatedTarget) this.isOver.set(false);
  }

  protected onDrop(event: DragEvent): void {
    this.isOver.set(false);
    if (!this.editor.canEdit || event.defaultPrevented) return;
    event.preventDefault();
    void this.#add([...(event.dataTransfer?.files ?? [])]);
  }

  #isHere({ file }: Media): boolean {
    return this.#photos.stored().has(file);
  }

  async #add(files: readonly File[]): Promise<void> {
    if (files.length > 0) await this.#import.addTo(this.person().id, files);
  }
}
