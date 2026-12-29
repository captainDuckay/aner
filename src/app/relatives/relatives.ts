import { Component, computed, inject, input } from '@angular/core';
import { MsrLinkOffIconComponent } from '@captains-chest/material-symbols-rounded-icons/link-off';
import { parentKinds } from '../family-tree/constants';
import { Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PersonLink } from '../person-link/person-link';
import { TreeDocument } from '../tree-document/tree-document';
import { setParentKinds } from '../tree-editing/functions';
import { TreeStore } from '../tree-store/tree-store';
import { bondLabels } from './constants';
import { listRelatives } from './functions';
import { Bond, Relative } from './models';

@Component({
  selector: 'app-relatives',
  imports: [MsrLinkOffIconComponent, PersonLink, Translate],
  templateUrl: './relatives.html',
  styleUrl: './relatives.scss',
})
export class Relatives {
  readonly person = input.required<Person>();
  readonly opensProfile = input(false);
  readonly canDisconnect = input(false);

  readonly #document = inject(TreeDocument);
  readonly #store = inject(TreeStore);

  protected readonly kinds = parentKinds.map((kind) => ({ kind, label: bondLabels[kind] }));
  protected readonly groups = computed(() => {
    const tree = this.#store.tree();
    return tree ? listRelatives(tree, this.person()) : [];
  });

  protected changeKind({ familyId, childId, kinds, slot }: Bond, kind: string): void {
    const next = parentKinds.find((known) => known === kind);
    if (!next) return;
    this.#document.edit(translate('relatives.connectionChanged'), (records) =>
      setParentKinds(records, { familyId, childId }, { ...kinds, [slot]: next }),
    );
  }

  protected disconnect({ person, detach }: Relative): void {
    if (!detach) return;
    this.#document.edit(
      translate('relatives.isNoLongerConnectedHere', { person: person.name }),
      detach,
    );
  }
}
