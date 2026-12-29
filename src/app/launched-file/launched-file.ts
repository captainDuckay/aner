import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TreeImport } from '../tree-import/tree-import';
import { LaunchWindow } from './models';

@Injectable({ providedIn: 'root' })
export class LaunchedFile {
  readonly #router = inject(Router);
  readonly #import = inject(TreeImport);

  start(): void {
    const { launchQueue } = globalThis as LaunchWindow;
    launchQueue?.setConsumer(({ files: [handle] }) => {
      if (handle) void this.#open(handle);
    });
  }

  async #open(handle: FileSystemFileHandle): Promise<void> {
    await this.#router.navigateByUrl('/');
    await this.#import.open(await handle.getFile(), handle);
  }
}
