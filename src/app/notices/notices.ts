import { Injectable, signal } from '@angular/core';
import { Notice, ProgressHandle, ProgressItem } from './models';

const noticeDurationMs = 6000;

@Injectable({ providedIn: 'root' })
export class Notices {
  readonly #current = signal<Notice | undefined>(undefined);
  readonly current = this.#current.asReadonly();
  readonly #question = signal<Notice | undefined>(undefined);
  readonly question = this.#question.asReadonly();
  readonly #progress = signal<readonly ProgressItem[]>([]);
  readonly progress = this.#progress.asReadonly();
  #nextProgressId = 1;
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

  startProgress(): ProgressHandle {
    const id = this.#nextProgressId++;
    let isDone = false;
    return {
      update: (done, total, text) => {
        if (isDone) return;
        this.#progress.update((items) => {
          const item: ProgressItem = { id, text, done, total };
          return items.some((existing) => existing.id === id)
            ? items.map((existing) => (existing.id === id ? item : existing))
            : [...items, item];
        });
      },
      finish: () => {
        if (isDone) return;
        isDone = true;
        this.#progress.update((items) => items.filter((item) => item.id !== id));
      },
    };
  }

  withdraw(): void {
    this.#question.set(undefined);
  }

  close(): void {
    clearTimeout(this.#timer);
    this.#current.set(undefined);
  }
}
