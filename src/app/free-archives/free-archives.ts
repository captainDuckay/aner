import { Component } from '@angular/core';
import { ArchiveLinks } from '../archive-links/archive-links';
import { countries } from '../archives/constants';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';

@Component({
  selector: 'app-free-archives',
  imports: [ArchiveLinks, Phrase, Reading, Screenshot, Translate],
  templateUrl: './free-archives.html',
  styleUrl: './free-archives.scss',
})
export class FreeArchives {
  protected readonly countries = countries;
}
