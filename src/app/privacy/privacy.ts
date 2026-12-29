import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { reportUrl } from '../site-footer/constants';
import { authorityUrl, keptInBrowser, processorLinks } from './constants';

@Component({
  selector: 'app-privacy',
  imports: [Phrase, Reading, Translate],
  templateUrl: './privacy.html',
  styleUrl: '../reading/table.scss',
})
export class Privacy {
  protected readonly keptInBrowser = keptInBrowser;
  protected readonly processorLinks = processorLinks;
  protected readonly authorityUrl = authorityUrl;
  protected readonly reportUrl = reportUrl;
}
