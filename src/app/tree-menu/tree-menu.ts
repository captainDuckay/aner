import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrBarChartIconComponent } from '@captains-chest/material-symbols-rounded-icons/bar-chart';
import { MsrBook2IconComponent } from '@captains-chest/material-symbols-rounded-icons/book-2';
import { MsrCompareArrowsIconComponent } from '@captains-chest/material-symbols-rounded-icons/compare-arrows';
import { MsrDescriptionIconComponent } from '@captains-chest/material-symbols-rounded-icons/description';
import { MsrDownloadIconComponent } from '@captains-chest/material-symbols-rounded-icons/download';
import { MsrEditIconComponent } from '@captains-chest/material-symbols-rounded-icons/edit';
import { MsrFlagIconComponent } from '@captains-chest/material-symbols-rounded-icons/flag';
import { MsrFolderOpenIconComponent } from '@captains-chest/material-symbols-rounded-icons/folder-open';
import { MsrHistory2IconComponent } from '@captains-chest/material-symbols-rounded-icons/history-2';
import { MsrInventory2IconComponent } from '@captains-chest/material-symbols-rounded-icons/inventory-2';
import { MsrIosShareIconComponent } from '@captains-chest/material-symbols-rounded-icons/ios-share';
import { MsrLibraryBooksIconComponent } from '@captains-chest/material-symbols-rounded-icons/library-books';
import { MsrPublicIconComponent } from '@captains-chest/material-symbols-rounded-icons/public';
import { MsrSaveIconComponent } from '@captains-chest/material-symbols-rounded-icons/save';
import { MsrSettingsIconComponent } from '@captains-chest/material-symbols-rounded-icons/settings';
import { MsrShieldPersonIconComponent } from '@captains-chest/material-symbols-rounded-icons/shield-person';
import { MsrUnfoldMoreIconComponent } from '@captains-chest/material-symbols-rounded-icons/unfold-more';
import { MsrUpgradeIconComponent } from '@captains-chest/material-symbols-rounded-icons/upgrade';
import { Editor } from '../editor/editor';
import { FindPhotos } from '../find-photos/find-photos';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { Photos } from '../photos/photos';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeExport } from '../tree-export/tree-export';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-tree-menu',
  imports: [
    FindPhotos,
    MsrBarChartIconComponent,
    MsrBook2IconComponent,
    MsrCompareArrowsIconComponent,
    MsrDescriptionIconComponent,
    MsrDownloadIconComponent,
    MsrEditIconComponent,
    MsrFlagIconComponent,
    MsrFolderOpenIconComponent,
    MsrHistory2IconComponent,
    MsrInventory2IconComponent,
    MsrIosShareIconComponent,
    MsrLibraryBooksIconComponent,
    MsrPublicIconComponent,
    MsrSaveIconComponent,
    MsrSettingsIconComponent,
    MsrShieldPersonIconComponent,
    MsrUnfoldMoreIconComponent,
    MsrUpgradeIconComponent,
    RouterLink,
    Translate,
  ],
  templateUrl: './tree-menu.html',
  styleUrl: './tree-menu.scss',
})
export class TreeMenu {
  protected readonly document = inject(TreeDocument);
  protected readonly export = inject(TreeExport);
  protected readonly editor = inject(Editor);

  protected readonly people = computed(() =>
    translate('counts.people', { count: this.document.tree()?.people.size ?? 0 }),
  );
  protected readonly welcomeLink = computed(() => ['/tree', this.#route.treeId() ?? '', 'welcome']);
  protected readonly bookLink = computed(() => this.#store.linkTo('book', this.#store.centre()));
  protected readonly sourcesLink = computed(() => this.#store.linkTo('sources'));
  protected readonly additionsLink = computed(() => this.#store.linkTo('additions'));
  protected readonly numbersLink = computed(() => this.#store.linkTo('numbers'));
  protected readonly publishLink = computed(() => this.#store.linkTo('publish'));
  protected readonly compareLink = computed(() => this.#store.linkTo('compare'));

  protected readonly missingPhotos = computed(() => this.#photos.missing().length);

  readonly #photos = inject(Photos);
  readonly #route = inject(TreeRoute);
  readonly #store = inject(TreeStore);
}
