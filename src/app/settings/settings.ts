import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MsrCloseIconComponent } from '@captains-chest/material-symbols-rounded-icons/close';
import { Agents } from '../agents/agents';
import { languageNames, languages } from '../language/constants';
import { Translate } from '../language/translate';
import { Language } from '../language/types';
import { Translator } from '../translator/translator';
import { agentChoices, appearances } from './constants';

// The script in index.html remembers and shows what is chosen, also on the pages without other code.
@Component({
  selector: 'dialog[app-settings]',
  imports: [MsrCloseIconComponent, Translate],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
  host: { id: 'settings', popover: '', 'aria-labelledby': 'settings-title' },
})
export class Settings {
  protected readonly agentChoices = agentChoices;
  protected readonly agents = inject(Agents);
  protected readonly appearances = appearances;
  protected readonly languages = languages;
  protected readonly languageNames = languageNames;

  readonly #router = inject(Router);
  readonly #translator = inject(Translator);

  // Parts of the front page have no code to change them with, so that page is loaded again instead.
  protected changeLanguage(language: Language): void {
    if (this.#router.url !== '/') void this.#translator.choose(language);
  }
}
