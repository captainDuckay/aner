import { Component } from '@angular/core';
import { FanPreview } from '../fan-preview/fan-preview';
import { Translate } from '../language/translate';
import { OpenChoices } from '../open-choices/open-choices';

@Component({
  selector: 'section[app-introduction]',
  imports: [FanPreview, OpenChoices, Translate],
  templateUrl: './introduction.html',
  styleUrl: './introduction.scss',
})
export class Introduction {}
