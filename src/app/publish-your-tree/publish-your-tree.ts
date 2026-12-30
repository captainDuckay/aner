import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { uploadGuideUrl } from './constants';

@Component({
  selector: 'app-publish-your-tree',
  imports: [Phrase, Reading, Translate],
  templateUrl: './publish-your-tree.html',
})
export class PublishYourTree {
  protected readonly uploadGuideUrl = uploadGuideUrl;
}
