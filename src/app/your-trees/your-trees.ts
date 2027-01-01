import { Component, inject, input } from '@angular/core';
import { MsrInventory2IconComponent } from '@captains-chest/material-symbols-rounded-icons/inventory-2';
import { Backups } from '../backup/backups';
import { Translate } from '../language/translate';
import { OpenChoices } from '../open-choices/open-choices';
import { StoredTree } from '../stored-tree/stored-tree';
import { StoredTree as StoredTreeModel } from '../tree-archive/models';

@Component({
  selector: 'section[app-your-trees]',
  imports: [MsrInventory2IconComponent, OpenChoices, StoredTree, Translate],
  templateUrl: './your-trees.html',
  styleUrl: './your-trees.scss',
})
export class YourTrees {
  protected readonly backups = inject(Backups);
  readonly trees = input.required<readonly StoredTreeModel[]>();
}
