import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { PlacePicture } from '../place-pictures/models';
import { PictureFiles } from '../place-pictures/picture-files';

@Component({
  selector: 'app-chapter-picture',
  templateUrl: './chapter-picture.html',
  styleUrl: './chapter-picture.scss',
})
export class ChapterPicture {
  readonly picture = input.required<PlacePicture>();

  readonly #files = inject(PictureFiles);

  protected readonly preview = computed(() => `url(${this.#files.previewOf(this.picture().id)})`);
  protected readonly address = computed(() => this.#files.addressOf(this.picture().id));
  protected readonly isSharp = linkedSignal({ source: this.address, computation: () => false });
}
