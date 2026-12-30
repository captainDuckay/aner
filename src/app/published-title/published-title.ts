import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { translate } from '../language/functions';
import { TranslationKey } from '../language/types';
import { PublishedFiles } from '../published-site/published-files';

@Injectable()
export class PublishedTitle extends TitleStrategy {
  readonly #files = inject(PublishedFiles);
  readonly #title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const page = this.buildTitle(snapshot) as TranslationKey | undefined;
    void this.#files.readSite().then((site) => {
      const name = site?.title || translate('common.familyTree');
      this.#title.setTitle(page ? `${translate(page)} · ${name}` : name);
    });
  }
}
