import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';

@Component({
  selector: 'app-keep-a-source-copy',
  imports: [Phrase, Reading, Screenshot, Translate],
  templateUrl: './keep-a-source-copy.html',
})
export class KeepASourceCopy {}
