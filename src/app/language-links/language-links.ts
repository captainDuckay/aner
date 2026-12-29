import { Component, computed, input } from '@angular/core';
import { languageNames } from '../language/constants';
import { otherLanguages, pagePath, translate } from '../language/functions';

@Component({
  selector: 'nav[app-language-links]',
  templateUrl: './language-links.html',
  styleUrl: './language-links.scss',
  host: { '[attr.aria-label]': 'label()' },
})
export class LanguageLinks {
  readonly page = input('');

  protected readonly label = computed(() => translate('languageLinks.otherLanguages'));
  protected readonly links = computed(() =>
    otherLanguages().map((language) => ({
      language,
      name: languageNames[language],
      address: pagePath(this.page(), language),
    })),
  );
}
