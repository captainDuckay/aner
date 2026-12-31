import { Component, computed, inject, input } from '@angular/core';
import { EvidenceMark } from '../evidence-mark/evidence-mark';
import { Person } from '../family-tree/models';
import { Translate } from '../language/translate';
import { Photo } from '../photo/photo';
import { Photos } from '../photos/photos';

@Component({
  selector: 'button[app-person-card]',
  imports: [EvidenceMark, Photo, Translate],
  templateUrl: './person-card.html',
  styleUrl: './person-card.scss',
  host: {
    type: 'button',
    '[class.is-centre]': 'isCentre()',
    '[class.is-partner]': 'isPartner()',
    '[class.is-selected]': 'isSelected()',
    '[attr.aria-pressed]': 'isSelected()',
    '[title]': 'person().name',
  },
})
export class PersonCard {
  readonly person = input.required<Person>();
  readonly isCentre = input(false);
  readonly isPartner = input(false);
  readonly isSelected = input(false);
  readonly isRepeated = input(false);

  readonly #photos = inject(Photos);
  protected readonly portrait = computed(() => this.#photos.portraitOf(this.person()));
}
