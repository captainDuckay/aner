import { Component } from '@angular/core';
import { PagePath } from '../language/page-path';
import { PicturePath } from '../language/picture-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { comparison } from './constants';

@Component({
  selector: 'app-myheritage-alternative',
  imports: [PicturePath, PagePath, Phrase, Reading, Translate],
  templateUrl: './myheritage-alternative.html',
  styleUrl: './myheritage-alternative.scss',
})
export class MyheritageAlternative {
  protected readonly comparison = comparison;
}
