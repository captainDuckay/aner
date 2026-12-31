import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Logo } from '../logo/logo';
import { Phrase } from '../phrase/phrase';
import { footerGroups, reportUrl, sourceUrl } from './constants';

@Component({
  selector: 'footer[app-site-footer]',
  imports: [Logo, Phrase, Translate],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
})
export class SiteFooter {
  protected readonly groups = footerGroups;
  protected readonly sourceUrl = sourceUrl;
  protected readonly reportUrl = reportUrl;
}
