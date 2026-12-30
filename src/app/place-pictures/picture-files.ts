import { Injectable, computed, resource, signal } from '@angular/core';
import { fetchData } from '../data-files/functions';
import { currentLanguage } from '../language/functions';
import { loadPictureTitles, pictureFolder, wideScreen } from './constants';
import previews from './previews.json';
import { PictureData, PictureId } from './types';

@Injectable({ providedIn: 'root' })
export class PictureFiles {
  readonly #screen = window.matchMedia?.(wideScreen);
  readonly #isWide = signal(this.#screen?.matches ?? false);
  readonly #pictures = resource({
    params: () => (this.#isWide() ? 'large' : 'small'),
    loader: ({ params }) => fetchData<PictureData>(`${pictureFolder}/${params}.json`),
  });
  readonly #titles = resource({
    params: () => currentLanguage(),
    loader: async ({ params }) => (await loadPictureTitles[params]()).default,
  });

  readonly titles = computed(() => (this.#titles.hasValue() ? this.#titles.value() : undefined));

  constructor() {
    this.#screen?.addEventListener('change', ({ matches }) => this.#isWide.set(matches));
  }

  previewOf(id: PictureId): string {
    return `data:image/webp;base64,${previews[id]}`;
  }

  addressOf(id: PictureId): string | undefined {
    const picture = this.#pictures.hasValue() ? this.#pictures.value()[id] : undefined;
    return picture && `data:image/avif;base64,${picture}`;
  }
}
