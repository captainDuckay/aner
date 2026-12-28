import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterStateSnapshot } from '@angular/router';
import { PageTitle } from '../page-title/page-title';
import { siteAddress, siteDescription } from './constants';

@Injectable()
export class PageHead extends PageTitle {
  readonly #meta = inject(Meta);
  readonly #document = inject(DOCUMENT);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    super.updateTitle(snapshot);
    const page = snapshot.root.firstChild;
    if (page?.data['isUnlisted']) {
      this.#meta.addTag({ name: 'robots', content: 'noindex' });
      return;
    }

    const path = page?.url.map(({ path }) => `${path}/`).join('') ?? '';
    const address = `${siteAddress}${path}`;
    const title = page?.title ?? '';
    const description = page?.data['description'] ?? siteDescription;
    this.#meta.updateTag({ name: 'description', content: description });
    this.#meta.addTags([
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'Aner' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: address },
      { property: 'og:image', content: `${siteAddress}preview.png` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: 'Your family tree, kept by you. A fan of ancestors.' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ]);

    const canonical = this.#document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = address;
    this.#document.head.appendChild(canonical);
    if (!path) this.#describeSite();
  }

  #describeSite(): void {
    const script = this.#document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Aner',
      url: siteAddress,
      description: siteDescription,
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' },
      license: 'https://opensource.org/license/mit',
      image: `${siteAddress}preview.png`,
    });
    this.#document.head.appendChild(script);
  }
}
