import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-smaller-backups',
  imports: [Phrase, Reading, Translate],
  templateUrl: './smaller-backups.html',
  styleUrl: './smaller-backups.scss',
})
export class SmallerBackups {
  protected readonly qualityRows = [
    {
      setting: 'smallerBackups.rowOriginal',
      saved: 'smallerBackups.rowOriginalSaved',
      faintInk: 'smallerBackups.rowOriginalFaint',
      colourInk: 'smallerBackups.rowOriginalColour',
      chosen: false,
    },
    {
      setting: 'smallerBackups.rowQ52',
      saved: 'smallerBackups.rowQ52Saved',
      faintInk: 'smallerBackups.rowQ52Faint',
      colourInk: 'smallerBackups.rowQ52Colour',
      chosen: false,
    },
    {
      setting: 'smallerBackups.rowQ75_420',
      saved: 'smallerBackups.rowQ75_420Saved',
      faintInk: 'smallerBackups.rowQ75_420Faint',
      colourInk: 'smallerBackups.rowQ75_420Colour',
      chosen: false,
    },
    {
      setting: 'smallerBackups.rowQ75_444',
      saved: 'smallerBackups.rowQ75_444Saved',
      faintInk: 'smallerBackups.rowQ75_444Faint',
      colourInk: 'smallerBackups.rowQ75_444Colour',
      chosen: true,
    },
  ] as const;
}
