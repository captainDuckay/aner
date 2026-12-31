import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  model,
} from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MsrArrowBackIconComponent } from '@captains-chest/material-symbols-rounded-icons/arrow-back';
import { MsrArrowForwardIconComponent } from '@captains-chest/material-symbols-rounded-icons/arrow-forward';
import { MsrCheckIconComponent } from '@captains-chest/material-symbols-rounded-icons/check';
import { MsrCloseIconComponent } from '@captains-chest/material-symbols-rounded-icons/close';
import { Editor } from '../editor/editor';
import { Media, Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { captionPhoto, preferPhoto, removePhoto } from '../photo-editing/functions';
import { Photo } from '../photo/photo';
import { Photos } from '../photos/photos';
import { TreeDocument } from '../tree-document/tree-document';

@Component({
  selector: 'dialog[app-photo-viewer]',
  imports: [
    FormField,
    MsrArrowBackIconComponent,
    MsrArrowForwardIconComponent,
    MsrCheckIconComponent,
    MsrCloseIconComponent,
    Photo,
    Translate,
  ],
  templateUrl: './photo-viewer.html',
  styleUrl: './photo-viewer.scss',
  host: {
    '[attr.aria-label]': 'label()',
    '(close)': 'leave()',
    '(keydown.arrowLeft)': 'step(-1, $event)',
    '(keydown.arrowRight)': 'step(1, $event)',
  },
})
export class PhotoViewer {
  readonly person = input<Person>();
  readonly pictures = input.required<readonly Media[]>();
  readonly openKey = model<string>();

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #photos = inject(Photos);

  protected readonly label = computed(() => translate('common.photo'));
  protected readonly position = computed(() =>
    this.pictures().findIndex(({ key }) => key === this.openKey()),
  );
  protected readonly media = computed<Media | undefined>(() => this.pictures()[this.position()]);
  protected readonly description = computed(
    () => this.media()?.title || translate('common.photoOf', { person: this.person()?.name ?? '' }),
  );
  protected readonly sizeLabel = computed(() =>
    this.isLarge()
      ? translate('photoViewer.showWholePhoto')
      : translate('photoViewer.showPhotoInFullSize'),
  );
  readonly #portrait = computed(() => {
    const person = this.person();
    return person && this.#photos.portraitOf(person);
  });
  protected readonly isMain = computed(() => this.#portrait()?.key === this.openKey());
  protected readonly canEdit = computed(
    () => this.#editor.canEdit && this.media()?.index !== undefined,
  );
  protected readonly isOwn = computed(() => this.media()?.ownerId === this.person()?.id);
  protected readonly isLarge = linkedSignal({ source: this.openKey, computation: () => false });
  protected readonly draft = linkedSignal(() => ({ caption: this.media()?.title ?? '' }));
  protected readonly fields = form(this.draft);

  constructor() {
    const dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      if (!this.media()) dialog.close();
      else if (!dialog.open) dialog.showModal();
    });
  }

  protected step(by: number, event?: Event): void {
    if (event?.target instanceof HTMLInputElement) return;
    const next = this.pictures()[this.position() + by];
    if (next) this.openKey.set(next.key);
  }

  protected leave(): void {
    this.saveCaption();
    this.openKey.set(undefined);
  }

  protected saveCaption(event?: Event): void {
    event?.preventDefault();
    const [media, caption] = [this.media(), this.draft().caption.trim()];
    if (!this.canEdit() || media?.index === undefined || caption === media.title) return;
    const { ownerId, index } = media;
    this.#document.edit(translate('photoViewer.savedCaption'), (records) =>
      captionPhoto(records, ownerId, index, caption),
    );
  }

  protected makeMain(): void {
    const media = this.media();
    if (media?.index === undefined) return;
    const { ownerId, index, file } = media;
    this.#document.edit(translate('photoViewer.changedMainPhoto'), (records) =>
      preferPhoto(records, ownerId, index),
    );
    this.openKey.set(this.#portrait()?.key ?? this.#keyOf(file));
  }

  protected remove(): void {
    const media = this.media();
    if (media?.index === undefined) return;
    const { ownerId, index } = media;
    this.#document.edit(translate('photoViewer.removedPhoto'), (records) =>
      removePhoto(records, ownerId, index),
    );
    this.openKey.set(undefined);
  }

  #keyOf(file: string): string | undefined {
    return this.pictures().find((picture) => picture.file === file)?.key;
  }
}
