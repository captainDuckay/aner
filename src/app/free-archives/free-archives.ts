import { Component } from '@angular/core';
import { ArchiveLinks } from '../archive-links/archive-links';
import { countries } from '../archives/constants';
import { PicturePath } from '../language/picture-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-free-archives',
  imports: [PicturePath, ArchiveLinks, Phrase, Reading, Translate],
  templateUrl: './free-archives.html',
})
export class FreeArchives {
  protected readonly countries = countries;
}
