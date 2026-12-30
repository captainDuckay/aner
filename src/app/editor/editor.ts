import { Injectable, inject, signal } from '@angular/core';
import { translate } from '../language/functions';
import { Notices } from '../notices/notices';
import { allowsEditing } from './constants';
import { EditorRequest } from './types';

const reopenDurationMs = 12_000;

@Injectable({ providedIn: 'root' })
export class Editor {
  readonly #notices = inject(Notices);
  readonly #request = signal<EditorRequest | undefined>(undefined);
  readonly #isOpen = signal(false);
  #hasTyping = false;

  readonly canEdit = inject(allowsEditing);
  readonly request = this.#request.asReadonly();
  readonly isOpen = this.#isOpen.asReadonly();

  open(request: EditorRequest): void {
    if (!this.canEdit) return;
    this.trackTyping(false);
    this.#request.set(request);
    this.#isOpen.set(true);
  }

  close(): void {
    this.#request.set(undefined);
    this.#isOpen.set(false);
  }

  trackTyping(hasTyping: boolean): void {
    this.#hasTyping = hasTyping;
  }

  leave(): void {
    if (!this.#isOpen()) return;
    if (!this.#hasTyping) return this.close();
    this.#isOpen.set(false);
    this.#notices.show(
      translate('editor.closedWithoutSaving'),
      translate('editor.openAgain'),
      () => this.#isOpen.set(this.#request() !== undefined),
      reopenDurationMs,
    );
  }
}
