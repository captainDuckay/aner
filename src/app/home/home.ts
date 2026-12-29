import { Component, computed, inject } from '@angular/core';
import { About } from '../about/about';
import { Introduction } from '../introduction/introduction';
import { LanguageLinks } from '../language-links/language-links';
import { SiteFooter } from '../site-footer/site-footer';
import { TreeArchive } from '../tree-archive/tree-archive';
import { YourTrees } from '../your-trees/your-trees';

@Component({
  selector: 'app-home',
  imports: [About, Introduction, LanguageLinks, SiteFooter, YourTrees],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  readonly #archive = inject(TreeArchive);
  protected readonly trees = computed(() => this.#archive.savedTrees() ?? []);
}
