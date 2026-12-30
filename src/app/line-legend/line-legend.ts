import { Component, computed, inject, input } from '@angular/core';
import { familyLines } from '../kinship/constants';
import { describeAncestor, grandparentsByLine } from '../kinship/functions';
import { Translate } from '../language/translate';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-line-legend',
  imports: [Translate],
  templateUrl: './line-legend.html',
  styleUrl: './line-legend.scss',
})
export class LineLegend {
  readonly hasLines = input(true);
  readonly hasDashes = input(false);

  readonly #store = inject(TreeStore);

  protected readonly entries = computed(() => {
    const [tree, focus] = [this.#store.shownTree(), this.#store.shownFocus()];
    if (!tree || !focus || !this.hasLines()) return [];
    const grandparents = grandparentsByLine(tree, focus);
    return familyLines.flatMap((line) => {
      const person = grandparents.get(line);
      return person ? [{ line, person, label: describeAncestor(person.sex, line) }] : [];
    });
  });
}
