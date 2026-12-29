import { Component } from '@angular/core';
import { PagePath } from '../language/page-path';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { Reading } from '../reading/reading';
import { countries, namesInOneFamily } from './constants';

@Component({
  selector: 'app-nordic-surnames',
  imports: [PagePath, Phrase, Reading, Translate],
  templateUrl: './nordic-surnames.html',
  styleUrl: './nordic-surnames.scss',
})
export class NordicSurnames {
  protected readonly namesInOneFamily = namesInOneFamily;
  protected readonly countries = countries;
}
