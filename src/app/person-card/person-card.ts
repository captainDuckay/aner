import { Component, input } from '@angular/core';
import { EvidenceMark } from '../evidence-mark/evidence-mark';
import { Person } from '../family-tree/models';

@Component({
  selector: 'button[app-person-card]',
  imports: [EvidenceMark],
  templateUrl: './person-card.html',
  styleUrl: './person-card.scss',
  host: {
    type: 'button',
    '[class.is-focus]': 'isFocus()',
    '[class.is-partner]': 'isPartner()',
    '[class.is-selected]': 'isSelected()',
    '[attr.aria-pressed]': 'isSelected()',
    '[title]': 'person().name',
  },
})
export class PersonCard {
  readonly person = input.required<Person>();
  readonly isFocus = input(false);
  readonly isPartner = input(false);
  readonly isSelected = input(false);
  readonly isRepeated = input(false);
}
