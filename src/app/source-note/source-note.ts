import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { MsrLibraryBooksIconComponent } from '@captains-chest/material-symbols-rounded-icons/library-books';
import { MsrOpenInNewIconComponent } from '@captains-chest/material-symbols-rounded-icons/open-in-new';
import { CopyDrop } from '../copy-drop/copy-drop';
import { CopyViewer } from '../copy-viewer/copy-viewer';
import { Editor } from '../editor/editor';
import { Reference } from '../family-tree/models';
import { KeepCopy } from '../keep-copy/keep-copy';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { describeUrl } from '../rich-text/functions';
import { RichText } from '../rich-text/rich-text';
import { findPageUrl } from '../source-copies/functions';
import { SourceCopyEntry } from '../source-copy/source-copy';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'details[app-source-note]',
  imports: [
    CopyViewer,
    KeepCopy,
    MsrChevronRightIconComponent,
    MsrLibraryBooksIconComponent,
    MsrOpenInNewIconComponent,
    RichText,
    RouterLink,
    SourceCopyEntry,
    Translate,
  ],
  templateUrl: './source-note.html',
  styleUrl: './source-note.scss',
  hostDirectives: [{ directive: CopyDrop, inputs: ['reference'] }],
})
export class SourceNote {
  readonly reference = input.required<Reference>();

  protected readonly editor = inject(Editor);
  readonly #store = inject(TreeStore);

  protected readonly sourcesLink = computed(() => this.#store.linkTo('sources'));
  protected readonly site = computed(() => describeUrl(this.reference().link));
  protected readonly openFile = signal<string | undefined>(undefined);
  protected readonly isOnlyOnline = computed(() => {
    const { copies, isOtherPeoplesTree } = this.reference();
    return copies.length === 0 && !isOtherPeoplesTree && findPageUrl(this.reference()) !== '';
  });
  protected readonly origin = computed(() => {
    const { publisher, isOtherPeoplesTree } = this.reference();
    return isOtherPeoplesTree ? translate('sourceNote.anotherFamilyTreeNotRecord') : publisher;
  });
}
