import { Component, computed, inject, resource } from '@angular/core';
import { MsrFileOpenIconComponent } from '@captains-chest/material-symbols-rounded-icons/file-open';
import { treeExtensions } from '../file-access/constants';
import { chooseFiles } from '../file-access/functions';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { TreeArchive } from '../tree-archive/tree-archive';
import { TreeComparison } from '../tree-comparison/tree-comparison';
import { TreeRoute } from '../tree-route/tree-route';

@Component({
  selector: 'app-compare-choices',
  imports: [MsrFileOpenIconComponent, Translate],
  templateUrl: './compare-choices.html',
  styleUrl: './compare-choices.scss',
})
export class CompareChoices {
  readonly #archive = inject(TreeArchive);
  readonly #route = inject(TreeRoute);
  protected readonly comparison = inject(TreeComparison);

  readonly #saved = resource({ loader: () => this.#archive.list() });
  protected readonly trees = computed(() =>
    (this.#saved.hasValue() ? this.#saved.value() : [])
      .filter(({ id }) => id !== this.#route.treeId())
      .map((tree) => ({ tree, people: translate('counts.people', { count: tree.peopleCount }) })),
  );

  protected async choose(): Promise<void> {
    const [file] = await chooseFiles(treeExtensions, false);
    if (file) await this.comparison.openFile(file);
  }
}
