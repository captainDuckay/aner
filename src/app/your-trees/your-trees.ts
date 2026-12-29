import { Component, input } from '@angular/core';
import { Translate } from '../language/translate';
import { OpenChoices } from '../open-choices/open-choices';
import { SavedTree } from '../saved-tree/saved-tree';
import { SavedTree as SavedTreeModel } from '../tree-archive/models';

@Component({
  selector: 'section[app-your-trees]',
  imports: [OpenChoices, SavedTree, Translate],
  templateUrl: './your-trees.html',
  styleUrl: './your-trees.scss',
})
export class YourTrees {
  readonly trees = input.required<readonly SavedTreeModel[]>();
}
