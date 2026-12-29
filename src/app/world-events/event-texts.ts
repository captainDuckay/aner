import { Injectable, computed, resource } from '@angular/core';
import { currentLanguage } from '../language/functions';
import { loadEventTexts } from './constants';

@Injectable({ providedIn: 'root' })
export class EventTexts {
  readonly #texts = resource({
    params: () => currentLanguage(),
    loader: async ({ params }) => (await loadEventTexts[params]()).default,
  });

  readonly hasFailed = computed(() => this.#texts.error() !== undefined);
  readonly all = computed(() => (this.#texts.hasValue() ? this.#texts.value() : undefined));

  retry(): void {
    this.#texts.reload();
  }
}
