import { Component, computed, inject, input } from '@angular/core';
import { MsrAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/add';
import { Editor } from '../editor/editor';
import { parentsOf } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { Relation } from '../tree-editing/types';
import { TreeStore } from '../tree-store/tree-store';

const relationLabels: readonly { readonly relation: Relation; readonly label: string }[] = [
  { relation: 'father', label: 'Father' },
  { relation: 'mother', label: 'Mother' },
  { relation: 'partner', label: 'Partner' },
  { relation: 'child', label: 'Child' },
  { relation: 'sibling', label: 'Sibling' },
];

@Component({
  selector: 'app-add-relatives',
  imports: [MsrAddIconComponent],
  templateUrl: './add-relatives.html',
  styleUrl: './add-relatives.scss',
  host: { role: 'group', 'aria-label': 'Add to the family' },
})
export class AddRelatives {
  readonly person = input.required<Person>();

  readonly #editor = inject(Editor);
  readonly #store = inject(TreeStore);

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
