import { Injectable, signal } from '@angular/core';
import { Notice } from './models';

const noticeDurationMs = 6000;

@Injectable({ providedIn: 'root' })
export class Notices {
  readonly #current = signal<Notice | undefined>(undefined);
  readonly current = this.#current.asReadonly();
  #timer: ReturnType<typeof setTimeout> | undefined;

  show(text: string, actionLabel?: string, act?: () => void): void {
    clearTimeout(this.#timer);
    this.#current.set({ text, actionLabel, act });
    this.#timer = setTimeout(() => this.close(), noticeDurationMs);
  }

  close(): void {
    clearTimeout(this.#timer);
    this.#current.set(undefined);
  }
}
