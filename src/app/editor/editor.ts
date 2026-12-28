import { Injectable, signal } from '@angular/core';
import { EditorRequest } from './types';

@Injectable({ providedIn: 'root' })
export class Editor {
  readonly #request = signal<EditorRequest | undefined>(undefined);
  readonly request = this.#request.asReadonly();

  open(request: EditorRequest): void {
    this.#request.set(request);
  }

  close(): void {
    this.#request.set(undefined);
  }
}
