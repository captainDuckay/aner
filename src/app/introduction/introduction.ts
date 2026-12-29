import { Component } from '@angular/core';
import { Translate } from '../language/translate';
import { OpenChoices } from '../open-choices/open-choices';

@Component({
  selector: 'section[app-introduction]',
  imports: [OpenChoices, Translate],
  templateUrl: './introduction.html',
  styleUrl: './introduction.scss',
})
export class Introduction {}
