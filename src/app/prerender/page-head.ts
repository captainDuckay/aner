import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterStateSnapshot } from '@angular/router';
import { PageTitle } from '../page-title/page-title';
import { siteAddress } from './constants';

@Injectable()
export class PageHead extends PageTitle {
  readonly #meta = inject(Meta);
  readonly #document = inject(DOCUMENT);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    super.updateTitle(snapshot);
    const page = snapshot.root.firstChild;
    const path = page?.url.map(({ path }) => `${path}/`).join('') ?? '';
    const description = page?.data['description'];
    if (description) this.#meta.updateTag({ name: 'description', content: description });

    const canonical = this.#document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = `${siteAddress}${path}`;
    this.#document.head.appendChild(canonical);
  }
}
