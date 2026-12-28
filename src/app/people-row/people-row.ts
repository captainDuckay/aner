import { Component, input } from '@angular/core';
import { EvidenceMark } from '../evidence-mark/evidence-mark';
import { keepInView } from '../keep-in-view/functions';
import { PersonRow } from '../people-table/models';

@Component({
  selector: 'tr[app-people-row]',
  imports: [EvidenceMark],
  templateUrl: './people-row.html',
  styleUrl: './people-row.scss',
  host: { '[class.is-selected]': 'isSelected()' },
})
export class PeopleRow {
  readonly row = input.required<PersonRow>();
  readonly isSelected = input(false);

  constructor() {
    keepInView(this.isSelected);
  }
}
