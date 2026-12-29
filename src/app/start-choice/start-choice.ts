import { Component, input } from '@angular/core';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { Person } from '../family-tree/models';
import { Translate } from '../language/translate';

@Component({
  selector: 'button[app-start-choice]',
  imports: [MsrChevronRightIconComponent, Translate],
  templateUrl: './start-choice.html',
  styleUrl: './start-choice.scss',
  host: { type: 'button' },
})
export class StartChoice {
  readonly person = input.required<Person>();
  readonly remark = input('');
  readonly isCurrent = input(false);
}
