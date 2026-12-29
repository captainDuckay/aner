import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';

@Component({
  selector: 'app-gedcom-viewer',
  imports: [Phrase, Reading, Screenshot, Translate],
  templateUrl: './gedcom-viewer.html',
})
export class GedcomViewer {}
