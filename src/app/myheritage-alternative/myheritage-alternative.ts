import { Component } from '@angular/core';
import { PagePath } from '../language/page-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';
import { comparison } from './constants';

@Component({
  selector: 'app-myheritage-alternative',
  imports: [PagePath, Phrase, Reading, Screenshot, Translate],
  templateUrl: './myheritage-alternative.html',
  styleUrl: './myheritage-alternative.scss',
})
export class MyheritageAlternative {
  protected readonly comparison = comparison;
}
