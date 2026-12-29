import { Component } from '@angular/core';
import { PagePath } from '../language/page-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { Screenshot } from '../screenshot/screenshot';
import { questions, recordKinds, waysOn } from './constants';

@Component({
  selector: 'app-beginners-guide',
  imports: [PagePath, Phrase, Reading, Screenshot, Translate],
  templateUrl: './beginners-guide.html',
  styleUrl: './beginners-guide.scss',
})
export class BeginnersGuide {
  protected readonly questions = questions;
  protected readonly recordKinds = recordKinds;
  protected readonly waysOn = waysOn;
}
