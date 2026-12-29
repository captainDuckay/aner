import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';
import { reportUrl } from '../site-footer/constants';
import { commonsUrl, sitesByCountry, smkUrl, trapUrl, wikidataUrl } from './constants';

@Component({
  selector: 'app-back-then',
  imports: [Phrase, Reading, Screenshot, Translate],
  templateUrl: './back-then.html',
  styleUrls: ['../reading/table.scss', './back-then.scss'],
})
export class BackThen {
  protected readonly sitesByCountry = sitesByCountry;
  protected readonly trapUrl = trapUrl;
  protected readonly wikidataUrl = wikidataUrl;
  protected readonly smkUrl = smkUrl;
  protected readonly commonsUrl = commonsUrl;
  protected readonly reportUrl = reportUrl;
}
