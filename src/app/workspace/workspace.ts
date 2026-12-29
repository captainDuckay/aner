import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { EditorDialog } from '../editor-dialog/editor-dialog';
import { Editor } from '../editor/editor';
import { Translate } from '../language/translate';
import { MainNav } from '../main-nav/main-nav';
import { NewerFile } from '../newer-file/newer-file';
import { PersonSummary } from '../person-summary/person-summary';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeExport } from '../tree-export/tree-export';
import { TreeHeader } from '../tree-header/tree-header';
import { defaultView } from '../tree-route/constants';
import { TreeRoute } from '../tree-route/tree-route';
import { TreeStore } from '../tree-store/tree-store';

const isTyping = ({ target }: Event): boolean =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement;

const hasOpenPopover = (): boolean => document.querySelector(':popover-open') !== null;

@Component({
  selector: 'app-workspace',
  imports: [
    EditorDialog,
    MainNav,
    NewerFile,
    PersonSummary,
    RouterLink,
    RouterOutlet,
    Translate,
    TreeHeader,
  ],
  templateUrl: './workspace.html',
  styleUrl: './workspace.scss',
  host: { '(document:keydown)': 'onShortcut($event)' },
})
export class Workspace {
  protected readonly store = inject(TreeStore);
  protected readonly export = inject(TreeExport);
  protected readonly startLink = computed(() => this.store.linkTo(defaultView));
  protected readonly isWelcome = computed(() => this.#route.view() === 'welcome');

  readonly #document = inject(TreeDocument);
  readonly #editor = inject(Editor);
  readonly #route = inject(TreeRoute);

  protected onShortcut(event: KeyboardEvent): void {
    if (this.#editor.isOpen()) return;
    if (event.key === 'Escape') {
      if (this.store.selected() && !hasOpenPopover()) this.store.select(undefined);
      return;
    }
    if (!event.metaKey && !event.ctrlKey) return;
    const key = event.key.toLowerCase();
    if (key === 's') {
      event.preventDefault();
      void this.export.save();
    }
    if (key === 'z' && !isTyping(event)) {
      event.preventDefault();
      if (event.shiftKey) this.#document.redo();
      else this.#document.undo();
    }
  }
}
