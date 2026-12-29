import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MsrFileOpenIconComponent } from '@captains-chest/material-symbols-rounded-icons/file-open';
import { Translate } from '../language/translate';
import { TreeImport } from '../tree-import/tree-import';

interface DroppedItem extends DataTransferItem {
  getAsFileSystemHandle?(): Promise<FileSystemHandle | null>;
}

const isFileHandle = (
  handle: FileSystemHandle | null | undefined,
): handle is FileSystemFileHandle => handle?.kind === 'file';

@Component({
  selector: 'app-open-file',
  imports: [MsrFileOpenIconComponent, Translate],
  templateUrl: './open-file.html',
  styleUrl: './open-file.scss',
  host: {
    '[class.is-over]': 'isOver()',
    '(document:dragover)': 'onDragOver($event)',
    '(document:dragleave)': 'onDragLeave($event)',
    '(document:drop)': 'onDrop($event)',
  },
})
export class OpenFile {
  protected readonly import = inject(TreeImport);
  protected readonly isOver = signal(false);
  protected readonly input = viewChild.required<ElementRef<HTMLInputElement>>('input');

  protected choose(): void {
    if (this.import.canPick) void this.import.pick();
    else this.input().nativeElement.click();
  }

  protected openChosen({ files }: HTMLInputElement): void {
    const file = files?.[0];
    if (file) void this.import.open(file);
  }

  protected onDragOver(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.isOver.set(true);
  }

  protected onDragLeave({ relatedTarget }: DragEvent): void {
    if (!relatedTarget) this.isOver.set(false);
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    const item = [...(event.dataTransfer?.items ?? [])].find(({ kind }) => kind === 'file');
    const file = item?.getAsFile();
    if (!item || !file) return;
    event.preventDefault();
    this.isOver.set(false);
    const handle = await (item as DroppedItem).getAsFileSystemHandle?.();
    await this.import.open(file, isFileHandle(handle) ? handle : undefined);
  }
}
