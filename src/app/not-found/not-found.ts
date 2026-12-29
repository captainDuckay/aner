import { Component } from '@angular/core';
import { PagePath } from '../language/page-path';
import { Translate } from '../language/translate';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-not-found',
  imports: [PagePath, Reading, Translate],
  templateUrl: './not-found.html',
})
export class NotFound {}
