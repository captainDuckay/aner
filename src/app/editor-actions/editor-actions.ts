import { Component, inject, input, output } from '@angular/core';
import { Editor } from '../editor/editor';

@Component({
  selector: 'footer[app-editor-actions]',
  templateUrl: './editor-actions.html',
  styleUrl: './editor-actions.scss',
})
export class EditorActions {
  readonly saveLabel = input('Save');
  readonly removeLabel = input('');
  readonly isBlank = input(false);
  readonly remove = output();

  protected readonly editor = inject(Editor);
}
