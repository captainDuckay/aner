import { Component, computed, inject, input } from '@angular/core';
import { MsrAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/add';
import { Editor } from '../editor/editor';
import { parentsOf } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { TranslationKey } from '../language/types';
import { Relation } from '../tree-editing/types';
import { TreeStore } from '../tree-store/tree-store';

const relationLabels: readonly { readonly relation: Relation; readonly label: TranslationKey }[] = [
  { relation: 'father', label: 'common.father' },
  { relation: 'mother', label: 'common.mother' },
  { relation: 'partner', label: 'common.partner' },
  { relation: 'child', label: 'common.child' },
  { relation: 'sibling', label: 'common.sibling' },
  { relation: 'associate', label: 'addRelatives.godparentOrWitness' },
];

@Component({
  selector: 'app-add-relatives',
  imports: [Translate, MsrAddIconComponent],
  templateUrl: './add-relatives.html',
  styleUrl: './add-relatives.scss',
  host: { role: 'group', '[attr.aria-label]': 'label()' },
})
export class AddRelatives {
  readonly person = input.required<Person>();

  readonly #editor = inject(Editor);
  readonly #store = inject(TreeStore);

  protected readonly label = computed(() => translate('addRelatives.addToFamily'));
  protected readonly options = computed(() => {
    const tree = this.#store.tree();
    const { father, mother } = tree
      ? parentsOf(tree, this.person())
      : { father: undefined, mother: undefined };
    const known = new Set<Relation>([
      ...(father ? (['father'] as const) : []),
      ...(mother ? (['mother'] as const) : []),
    ]);
    return relationLabels.filter(({ relation }) => !known.has(relation));
  });

  protected add(relation: Relation): void {
    this.#editor.open({ kind: 'relative', personId: this.person().id, relation });
  }
}
