import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Translate } from '../language/translate';
import { OpenFile } from '../open-file/open-file';

@Component({
  selector: 'app-open-choices',
  imports: [OpenFile, RouterLink, Translate],
  templateUrl: './open-choices.html',
  styleUrl: './open-choices.scss',
})
export class OpenChoices {}
