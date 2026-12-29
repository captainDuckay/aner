import { Component, inject } from '@angular/core';
import { MsrRedoIconComponent } from '@captains-chest/material-symbols-rounded-icons/redo';
import { MsrUndoIconComponent } from '@captains-chest/material-symbols-rounded-icons/undo';
import { Translate } from '../language/translate';
import { MainNav } from '../main-nav/main-nav';
import { PersonSearch } from '../person-search/person-search';
import { SaveStatus } from '../save-status/save-status';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeMenu } from '../tree-menu/tree-menu';

@Component({
  selector: 'header[app-tree-header]',
  imports: [
    MainNav,
    MsrRedoIconComponent,
    MsrUndoIconComponent,
    PersonSearch,
    SaveStatus,
    Translate,
    TreeMenu,
  ],
  templateUrl: './tree-header.html',
  styleUrl: './tree-header.scss',
})
export class TreeHeader {
  protected readonly document = inject(TreeDocument);
}
