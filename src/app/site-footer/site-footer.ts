import { Component } from '@angular/core';
import { PagePath } from '../language/page-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { readingPages, reportUrl, sourceUrl } from './constants';

@Component({
  selector: 'footer[app-site-footer]',
  imports: [PagePath, Phrase, Translate],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
})
export class SiteFooter {
  protected readonly pages = readingPages;
  protected readonly sourceUrl = sourceUrl;
  protected readonly reportUrl = reportUrl;
}
