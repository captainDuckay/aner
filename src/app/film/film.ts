import { Component, DestroyRef, inject, resource, signal } from '@angular/core';
import { MsrPlayArrowIconComponent } from '@captains-chest/material-symbols-rounded-icons/play-arrow';
import { currentLanguage } from '../language/functions';
import { Translate } from '../language/translate';
import { filmFolder } from './constants';

@Component({
  selector: 'section[app-film]',
  imports: [MsrPlayArrowIconComponent, Translate],
  templateUrl: './film.html',
  styleUrl: './film.scss',
})
export class Film {
  readonly #isWanted = signal(false);

  protected readonly greatGrandparents = [1, 2, 3, 4, 5, 6, 7, 8];

  // Safari only plays a file from a host that can send a part of it, and Cloudflare sends all of it.
  protected readonly film = resource({
    params: () => (this.#isWanted() ? currentLanguage() : undefined),
    loader: async ({ params: language, abortSignal }) => {
      const response = await fetch(`${filmFolder}/${language}.mp4`, { signal: abortSignal });
      if (!response.ok) throw new Error(`The film was answered with ${response.status}`);
      return URL.createObjectURL(await response.blob());
    },
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.film.hasValue()) URL.revokeObjectURL(this.film.value());
    });
  }

  protected play(): void {
    if (this.#isWanted()) this.film.reload();
    else this.#isWanted.set(true);
  }
}
