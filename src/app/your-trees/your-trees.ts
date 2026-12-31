import { Component, input } from '@angular/core';
import { Translate } from '../language/translate';
import { OpenChoices } from '../open-choices/open-choices';
import { StoredTree } from '../stored-tree/stored-tree';
import { StoredTree as StoredTreeModel } from '../tree-archive/models';

@Component({
  selector: 'section[app-your-trees]',
  imports: [OpenChoices, StoredTree, Translate],
  templateUrl: './your-trees.html',
  styleUrl: './your-trees.scss',
})
export class YourTrees {
  readonly trees = input.required<readonly StoredTreeModel[]>();
}
