import { DOCUMENT, PlatformLocation } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Router, TitleStrategy } from '@angular/router';
import { chosenLanguageKey, loadTranslations } from '../language/constants';
import { showTranslations } from '../language/functions';
import { Language } from '../language/types';
import { languageOfPage } from './functions';

@Injectable({ providedIn: 'root' })
export class Translator {
  readonly #page = inject(DOCUMENT).documentElement;
  readonly #location = inject(PlatformLocation);
  readonly #router = inject(Router);
  readonly #titles = inject(TitleStrategy);

  start(): Promise<void> {
    return this.#show(languageOfPage(this.#location.pathname, this.#page.lang));
  }

  async choose(language: Language): Promise<void> {
    await this.#show(language);
    this.#titles.updateTitle(this.#router.routerState.snapshot);
    try {
      localStorage.setItem(chosenLanguageKey, language);
    } catch {
      return;
    }
  }

  async #show(language: Language): Promise<void> {
    const { default: translations } = await loadTranslations[language]();
    showTranslations(language, translations);
    this.#page.lang = language;
  }
}
