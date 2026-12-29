import { Component, computed, inject } from '@angular/core';
import { familyLines } from '../kinship/constants';
import { describeAncestor, grandparentsByLine } from '../kinship/functions';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-line-legend',
  templateUrl: './line-legend.html',
  styleUrl: './line-legend.scss',
})
export class LineLegend {
  readonly #store = inject(TreeStore);

  protected readonly entries = computed(() => {
    const [tree, focus] = [this.#store.tree(), this.#store.focus()];
    if (!tree || !focus) return [];
    const grandparents = grandparentsByLine(tree, focus);
    return familyLines.flatMap((line) => {
      const person = grandparents.get(line);
      return person ? [{ line, person, label: describeAncestor(person.sex, line) }] : [];
    });
  });
}
