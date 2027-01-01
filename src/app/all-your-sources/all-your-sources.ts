import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';

@Component({
  selector: 'app-all-your-sources',
  imports: [Phrase, Reading, Screenshot, Translate],
  templateUrl: './all-your-sources.html',
})
export class AllYourSources {}
