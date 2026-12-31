import { Directive, inject, input, signal } from '@angular/core';
import { Editor } from '../editor/editor';
import { Reference } from '../family-tree/models';
import { PhotoImport } from '../photo-import/photo-import';

@Directive({
  selector: '[app-copy-drop]',
  host: {
    '[class.is-over]': 'isOver()',
    '(dragover)': 'onDragOver($event)',
    '(dragleave)': 'isOver.set(false)',
    '(drop)': 'onDrop($event)',
  },
})
export class CopyDrop {
  readonly reference = input.required<Reference>();

  readonly #editor = inject(Editor);
  readonly #import = inject(PhotoImport);
  protected readonly isOver = signal(false);

  protected onDragOver(event: DragEvent): void {
    if (!this.#editor.canEdit || !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.isOver.set(true);
  }

  protected onDrop(event: DragEvent): void {
    this.isOver.set(false);
    const files = [...(event.dataTransfer?.files ?? [])];
    if (!this.#editor.canEdit || files.length === 0) return;
    event.preventDefault();
    void this.#import.keepCopies(this.reference(), files);
  }
}
