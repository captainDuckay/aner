import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { MsrAccountTreeIconComponent } from '@captains-chest/material-symbols-rounded-icons/account-tree';
import { MsrLinkOffIconComponent } from '@captains-chest/material-symbols-rounded-icons/link-off';
import { parentKinds } from '../family-tree/constants';
import { parentFamiliesOf } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { ancestorsOf } from '../kinship/functions';
import { joinInWords, translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PersonLink } from '../person-link/person-link';
import { TreeDocument } from '../tree-document/tree-document';
import { setParentKinds } from '../tree-editing/functions';
import { defaultView } from '../tree-route/constants';
import { TreeStore } from '../tree-store/tree-store';
import { bondLabels } from './constants';
import { listRelatives } from './functions';
import { Bond, Relative, RelativeGroup } from './models';

@Component({
  selector: 'app-relatives',
  imports: [MsrAccountTreeIconComponent, MsrLinkOffIconComponent, PersonLink, Translate],
  templateUrl: './relatives.html',
  styleUrl: './relatives.scss',
})
export class Relatives {
  readonly person = input.required<Person>();
  readonly opensProfile = input(false);
  readonly canDisconnect = input(false);
  readonly choosesParents = input(false);

  readonly #document = inject(TreeDocument);
  readonly #store = inject(TreeStore);
  readonly #router = inject(Router);

  protected readonly kinds = parentKinds.map((kind) => ({ kind, label: bondLabels[kind] }));
  protected readonly groups = computed(() => {
    const tree = this.#store.tree();
    return tree ? listRelatives(tree, this.person()) : [];
  });

  protected readonly otherParentFamilyIds = computed<readonly string[]>(() => {
    const tree = this.#store.shownTree();
    const person = tree?.people.get(this.person().id);
    if (!tree || !person || !this.choosesParents()) return [];
    return parentFamiliesOf(tree, person)
      .map(({ id }) => id)
      .filter((id) => id !== person.parentFamilyIds[0]);
  });

  protected describeParents({ people }: RelativeGroup): string {
    return translate('relatives.showInChartWho', {
      parents: joinInWords(people.map(({ person }) => person.name)),
    });
  }

  protected showParents(familyId: string): void {
    const person = this.person();
    this.#store.chooseParents(person.id, familyId);
    const [tree, focus] = [this.#store.shownTree(), this.#store.shownFocus()];
    const view = this.#store.chartView();
    const hasAncestors = view !== 'descendants';
    const isShown =
      tree &&
      focus &&
      ancestorsOf(tree, focus).some((ancestor) => ancestor.person.id === person.id);
    if (hasAncestors && isShown) return;
    void this.#router.navigate([...this.#store.linkTo(hasAncestors ? view : defaultView, person)], {
      queryParamsHandling: 'preserve',
    });
  }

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
