import { Component } from '@angular/core';
import { PagePath } from '../language/page-path';
import { PicturePath } from '../language/picture-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-gedcom-viewer',
  imports: [PicturePath, PagePath, Phrase, Reading, Translate],
  templateUrl: './gedcom-viewer.html',
})
export class GedcomViewer {}
