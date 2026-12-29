import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterStateSnapshot } from '@angular/router';
import { languages, siteAddress } from '../language/constants';
import { currentLocale, pageAddress, picturePath, translate } from '../language/functions';
import { TranslationKey } from '../language/types';
import { PageTitle } from '../page-title/page-title';
import { siteDescription } from './constants';
import { findPage } from './functions';

@Injectable()
export class PageHead extends PageTitle {
  readonly #meta = inject(Meta);
  readonly #document = inject(DOCUMENT);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    super.updateTitle(snapshot);
    const page = findPage(snapshot.root);
    if (page.data['isUnlisted']) {
      this.#meta.addTag({ name: 'robots', content: 'noindex' });
      return;
    }

    const path = page.url.map(({ path }) => `${path}/`).join('');
    const address = pageAddress(path);
    const title = translate(page.title as TranslationKey);
    const description = translate(page.data['description'] ?? siteDescription);
    this.#meta.updateTag({ name: 'description', content: description });
    this.#meta.addTags([
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'Aner' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: address },
      { property: 'og:locale', content: currentLocale().replace('-', '_') },
      { property: 'og:image', content: `${siteAddress}${picturePath('preview.png')}` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      {
        property: 'og:image:alt',
        content: translate('prerender.yourFamilyTreeKeptBy'),
      },
      { name: 'twitter:card', content: 'summary_large_image' },
    ]);

    this.#addLink('canonical', address);
    for (const language of languages) {
      this.#addLink('alternate', pageAddress(path, language), language);
    }
    this.#addLink('alternate', pageAddress(path, 'en'), 'x-default');
    if (!path) this.#describeSite(address);
  }

  #addLink(relation: string, address: string, language?: string): void {
    const link = this.#document.createElement('link');
    link.rel = relation;
    if (language) link.hreflang = language;
    link.href = address;
    this.#document.head.appendChild(link);
  }

  #describeSite(address: string): void {
    const script = this.#document.createElement('script');
    script.type = 'application/ld+json';
    const application = {
      '@type': 'WebApplication',
      name: 'Aner',
      url: address,
      inLanguage: languages,
      description: translate(siteDescription),
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Any',
      browserRequirements: translate('prerender.requiresJavascript'),
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' },
      license: 'https://opensource.org/license/mit',
      image: `${siteAddress}${picturePath('preview.png')}`,
    };
    // Google reads the name of a site from its front page only.
    const site = {
      '@type': 'WebSite',
      name: 'Aner',
      alternateName: ['Aner family tree', 'aner.app'],
      url: siteAddress,
    };
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': address === siteAddress ? [site, application] : [application],
    });
    this.#document.head.appendChild(script);
  }
}
