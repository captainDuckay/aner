import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EvidenceMark } from '../evidence-mark/evidence-mark';
import { Person } from '../family-tree/models';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-person-link',
  imports: [EvidenceMark, RouterLink],
  templateUrl: './person-link.html',
  styleUrl: './person-link.scss',
})
export class PersonLink {
  readonly person = input.required<Person>();
  readonly role = input('');
  readonly opensProfile = input(false);
  readonly showsEvidence = input(true);

  readonly #store = inject(TreeStore);

  protected readonly target = computed(() =>
    this.opensProfile()
      ? { link: this.#store.linkTo('person', this.person()), query: {} }
      : { link: [], query: { person: this.person().id } },
  );
}
