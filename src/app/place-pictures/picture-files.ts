import { Injectable, computed, resource } from '@angular/core';
import { fetchData } from '../data-files/functions';
import { currentLanguage } from '../language/functions';
import { loadPictureTitles, pictureFolder } from './constants';
import { PictureData, PictureId } from './types';

@Injectable({ providedIn: 'root' })
export class PictureFiles {
  readonly #pictures = resource({
    loader: () => fetchData<PictureData>(`${pictureFolder}/pictures.json`),
  });
  readonly #titles = resource({
    params: () => currentLanguage(),
    loader: async ({ params }) => (await loadPictureTitles[params]()).default,
  });

  readonly titles = computed(() => (this.#titles.hasValue() ? this.#titles.value() : undefined));

  addressOf(id: PictureId): string | undefined {
    const picture = this.#pictures.hasValue() ? this.#pictures.value()[id] : undefined;
    return picture && `data:image/avif;base64,${picture}`;
  }
}
