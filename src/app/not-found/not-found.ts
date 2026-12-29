import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { Reading } from '../reading/reading';

@Component({
  selector: 'app-not-found',
  imports: [Reading, Translate],
  templateUrl: './not-found.html',
})
export class NotFound {}
