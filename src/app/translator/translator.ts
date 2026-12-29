import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Router, TitleStrategy } from '@angular/router';
import { languages, loadTranslations } from '../language/constants';
import { showTranslations } from '../language/functions';
import { Language } from '../language/types';

@Injectable({ providedIn: 'root' })
export class Translator {
  readonly #page = inject(DOCUMENT).documentElement;
  readonly #router = inject(Router);
  readonly #titles = inject(TitleStrategy);

  start(): Promise<void> {
    return this.#show(languages.find((language) => language === this.#page.lang) ?? 'en');
  }

  async choose(language: Language): Promise<void> {
    await this.#show(language);
    this.#titles.updateTitle(this.#router.routerState.snapshot);
  }

  async #show(language: Language): Promise<void> {
    const { default: translations } = await loadTranslations[language]();
    showTranslations(language, translations);
    this.#page.lang = language;
  }
}
