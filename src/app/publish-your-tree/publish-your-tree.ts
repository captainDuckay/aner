import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { composeFile, searchConsoleUrl } from './constants';

@Component({
  selector: 'app-publish-your-tree',
  imports: [Phrase, Reading, Translate],
  templateUrl: './publish-your-tree.html',
  styleUrl: './publish-your-tree.scss',
})
export class PublishYourTree {
  protected readonly composeFile = composeFile;
  protected readonly searchConsoleUrl = searchConsoleUrl;
}
