import { Component, inject, input, output } from '@angular/core';
import { Editor } from '../editor/editor';
import { Translate } from '../language/translate';

@Component({
  selector: 'footer[app-editor-actions]',
  imports: [Translate],
  templateUrl: './editor-actions.html',
  styleUrl: './editor-actions.scss',
})
export class EditorActions {
  readonly saveLabel = input<string>();
  readonly removeLabel = input('');
  readonly isBlank = input(false);
  readonly remove = output();

  protected readonly editor = inject(Editor);
}
