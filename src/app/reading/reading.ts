import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { LanguageLinks } from '../language-links/language-links';
import { PagePath } from '../language/page-path';
import { readingPages } from '../site-footer/constants';
import { SiteFooter } from '../site-footer/site-footer';

@Component({
  selector: 'app-reading',
  imports: [LanguageLinks, PagePath, SiteFooter],
  templateUrl: './reading.html',
  styleUrl: './reading.scss',
})
export class Reading {
  readonly heading = input.required<string>();
  readonly introduction = input.required<string>();

  readonly #address = `${inject(Router).url}/`;
  protected readonly page =
    readingPages.find(({ address }) => this.#address.endsWith(`/${address}`))?.address ?? '';
}
