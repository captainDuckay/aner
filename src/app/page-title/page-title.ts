import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

import { translate } from '../language/functions';
import { TranslationKey } from '../language/types';

const appName = 'Aner';

@Injectable({ providedIn: 'root' })
export class PageTitle extends TitleStrategy {
  readonly #title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const page = this.buildTitle(snapshot) as TranslationKey | undefined;
    this.#title.setTitle(page ? `${translate(page)} · ${appName}` : appName);
  }
}
