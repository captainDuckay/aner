import { Injectable, signal } from '@angular/core';
import { Notice } from './models';

const noticeDurationMs = 6000;

@Injectable({ providedIn: 'root' })
export class Notices {
  readonly #current = signal<Notice | undefined>(undefined);
  readonly current = this.#current.asReadonly();
  readonly #question = signal<Notice | undefined>(undefined);
  readonly question = this.#question.asReadonly();
  #timer: ReturnType<typeof setTimeout> | undefined;

  show(text: string, actionLabel?: string, act?: () => void, durationMs = noticeDurationMs): void {
    clearTimeout(this.#timer);
    this.#current.set({ text, actionLabel, act });
    this.#timer = setTimeout(() => this.close(), durationMs);
  }

  // A question stays until the person has answered it.
  ask(text: string, actionLabel: string, act: () => void): void {
    this.#question.set({ text, actionLabel, act });
  }

  withdraw(): void {
    this.#question.set(undefined);
  }

  close(): void {
    clearTimeout(this.#timer);
    this.#current.set(undefined);
  }
}
