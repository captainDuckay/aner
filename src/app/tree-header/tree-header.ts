import { Component, inject } from '@angular/core';
import { MsrRedoIconComponent } from '@captains-chest/material-symbols-rounded-icons/redo';
import { MsrUndoIconComponent } from '@captains-chest/material-symbols-rounded-icons/undo';
import { AgentLog } from '../agent-log/agent-log';
import { AgentStatus } from '../agent-status/agent-status';
import { Translate } from '../language/translate';
import { MainNav } from '../main-nav/main-nav';
import { PersonSearch } from '../person-search/person-search';
import { SaveStatus } from '../save-status/save-status';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeMenu } from '../tree-menu/tree-menu';

@Component({
  selector: 'header[app-tree-header]',
  imports: [
    AgentStatus,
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
  protected readonly agentLog = inject(AgentLog);
  protected readonly document = inject(TreeDocument);
}
