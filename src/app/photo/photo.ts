import { Directive, inject, input, resource } from '@angular/core';
import { Media } from '../family-tree/models';
import { Photos } from '../photos/photos';

@Directive({
  selector: 'img[app-photo]',
  host: { '[attr.src]': 'address.value()', decoding: 'async' },
})
export class Photo {
  readonly media = input.required<Media>();
  readonly isSmall = input(false);

  readonly #photos = inject(Photos);
  protected readonly address = resource({
    params: () => {
      const [{ file, crop }, isSmall] = [this.media(), this.isSmall()];
      return isSmall ? { file, crop, isSmall } : { file };
    },
    loader: ({ params }) => this.#photos.addressOf(params),
  });
}
