import { Component, inject, linkedSignal } from '@angular/core';
import { Router } from '@angular/router';
import { About } from '../about/about';
import { FanPreview } from '../fan-preview/fan-preview';
import { Film } from '../film/film';
import { Introduction } from '../introduction/introduction';
import { Logo } from '../logo/logo';
import { SettingsButton } from '../settings-button/settings-button';
import { SiteFooter } from '../site-footer/site-footer';
import { StoredTree } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';
import { TreeImport } from '../tree-import/tree-import';
import { YourTrees } from '../your-trees/your-trees';
import { HomeState } from './models';

@Component({
  selector: 'app-home',
  imports: [About, FanPreview, Film, Introduction, Logo, SettingsButton, SiteFooter, YourTrees],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  readonly #archive = inject(TreeArchive);
  readonly #import = inject(TreeImport);
  readonly #router = inject(Router);

  // A tree is saved just before it opens. The page would change its shape for that moment.
  protected readonly trees = linkedSignal<HomeState, readonly StoredTree[]>({
    source: () => ({
      trees: this.#archive.storedTrees() ?? [],
      isLeaving: this.#import.isReading() || this.#router.currentNavigation() !== null,
    }),
    computation: ({ trees, isLeaving }, previous) =>
      isLeaving && previous ? previous.value : trees,
  });
}
