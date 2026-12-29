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
import { MsrIosShareIconComponent } from '@captains-chest/material-symbols-rounded-icons/ios-share';
import { MsrLibraryBooksIconComponent } from '@captains-chest/material-symbols-rounded-icons/library-books';
import { MsrSaveIconComponent } from '@captains-chest/material-symbols-rounded-icons/save';
import { MsrShieldPersonIconComponent } from '@captains-chest/material-symbols-rounded-icons/shield-person';
import { MsrTranslateIconComponent } from '@captains-chest/material-symbols-rounded-icons/translate';
import { MsrUnfoldMoreIconComponent } from '@captains-chest/material-symbols-rounded-icons/unfold-more';
import { Editor } from '../editor/editor';
import { FindPhotos } from '../find-photos/find-photos';
import { languageNames } from '../language/constants';
import { otherLanguages, translate } from '../language/functions';
import { Translate } from '../language/translate';
import { Photos } from '../photos/photos';
import { Translator } from '../translator/translator';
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
    MsrIosShareIconComponent,
    MsrLibraryBooksIconComponent,
    MsrSaveIconComponent,
    MsrShieldPersonIconComponent,
    MsrTranslateIconComponent,
    MsrUnfoldMoreIconComponent,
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
  protected readonly translator = inject(Translator);

  protected readonly languages = computed(otherLanguages);
  protected readonly languageNames = languageNames;

  protected readonly people = computed(() =>
    translate('counts.people', { count: this.document.tree()?.people.size ?? 0 }),
  );
  protected readonly welcomeLink = computed(() => ['/tree', this.#route.treeId() ?? '', 'welcome']);
  protected readonly bookLink = computed(() => this.#store.linkTo('book', this.#store.focus()));
  protected readonly sourcesLink = computed(() => this.#store.linkTo('sources'));
  protected readonly numbersLink = computed(() => this.#store.linkTo('numbers'));
  protected readonly compareLink = computed(() => this.#store.linkTo('compare'));

  protected readonly missingPhotos = computed(() => this.#photos.missing().length);

  readonly #photos = inject(Photos);
  readonly #route = inject(TreeRoute);
  readonly #store = inject(TreeStore);
}
