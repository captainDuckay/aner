import { Component, input } from '@angular/core';
import { GuideSection as Section } from '../guide/models';
import { Translate } from '../language/translate';

@Component({
  selector: 'section[app-guide-section]',
  imports: [Translate],
  templateUrl: './guide-section.html',
  styleUrl: './guide-section.scss',
})
export class GuideSection {
  readonly section = input.required<Section>();
}
