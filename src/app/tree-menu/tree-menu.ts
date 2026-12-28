import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrDescriptionIconComponent } from '@captains-chest/material-symbols-rounded-icons/description';
import { MsrDownloadIconComponent } from '@captains-chest/material-symbols-rounded-icons/download';
import { MsrEditIconComponent } from '@captains-chest/material-symbols-rounded-icons/edit';
import { MsrFlagIconComponent } from '@captains-chest/material-symbols-rounded-icons/flag';
import { MsrFolderOpenIconComponent } from '@captains-chest/material-symbols-rounded-icons/folder-open';
import { MsrSaveIconComponent } from '@captains-chest/material-symbols-rounded-icons/save';
import { MsrShieldPersonIconComponent } from '@captains-chest/material-symbols-rounded-icons/shield-person';
import { MsrUnfoldMoreIconComponent } from '@captains-chest/material-symbols-rounded-icons/unfold-more';
import { Editor } from '../editor/editor';
import { FindPhotos } from '../find-photos/find-photos';
import { Photos } from '../photos/photos';
import { countOf } from '../text/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeExport } from '../tree-export/tree-export';
import { TreeRoute } from '../tree-route/tree-route';

@Component({
  selector: 'app-tree-menu',
  imports: [
    FindPhotos,
    MsrDescriptionIconComponent,
    MsrDownloadIconComponent,
    MsrEditIconComponent,
    MsrFlagIconComponent,
    MsrFolderOpenIconComponent,
    MsrSaveIconComponent,
    MsrShieldPersonIconComponent,
    MsrUnfoldMoreIconComponent,
    RouterLink,
  ],
  templateUrl: './tree-menu.html',
  styleUrl: './tree-menu.scss',
})
export class TreeMenu {
  protected readonly document = inject(TreeDocument);
  protected readonly export = inject(TreeExport);
  protected readonly editor = inject(Editor);

  protected readonly people = computed(() =>
    countOf(this.document.tree()?.people.size ?? 0, 'person', 'people'),
  );
  protected readonly welcomeLink = computed(() => ['/tree', this.#route.treeId() ?? '', 'welcome']);

  protected readonly missingPhotos = computed(() => this.#photos.missing().length);

  readonly #photos = inject(Photos);
  readonly #route = inject(TreeRoute);
}
