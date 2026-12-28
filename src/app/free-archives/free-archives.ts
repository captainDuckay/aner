import { Component } from '@angular/core';
import { ArchiveLinks } from '../archive-links/archive-links';
import { countries } from '../archives/constants';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-free-archives',
  imports: [ArchiveLinks, Reading],
  templateUrl: './free-archives.html',
})
export class FreeArchives {
  protected readonly countries = countries;
}
