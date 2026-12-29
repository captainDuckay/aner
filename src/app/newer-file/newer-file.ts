import { Component, Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Translate } from '../language/translate';
import { TreeExport } from '../tree-export/tree-export';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-newer-file',
  imports: [Translate],
  templateUrl: './newer-file.html',
  styleUrl: './newer-file.scss',
  host: { role: 'alert' },
})
export class NewerFile {
  readonly #injector = inject(Injector);
  readonly #router = inject(Router);
  readonly #store = inject(TreeStore);
  protected readonly export = inject(TreeExport);

  protected async compare(): Promise<void> {
    const file = this.export.newerFile();
    if (!file) return;
    const { TreeComparison } = await import('../tree-comparison/tree-comparison');
    await this.#injector.get(TreeComparison).openFile(file);
    await this.#router.navigate([...this.#store.linkTo('compare')]);
  }
}
