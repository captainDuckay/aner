import { Injectable, computed, inject, signal } from '@angular/core';
import { lastLookKey } from './constants';
import { finishLook, isUnseen, readLook, startLook } from './functions';
import { Look } from './models';
import { PublishedFiles } from './published-files';

// Remembers in the browser of the visitor which version they saw last, and tells nobody.
@Injectable()
export class LastLook {
  readonly #files = inject(PublishedFiles);
  readonly #publishedAt = signal(0);
  readonly #look = signal<Look | undefined>(undefined);
  readonly #start = this.#recall().catch(() => undefined);

  readonly hasNews = computed(() => {
    const look = this.#look();
    return look !== undefined && isUnseen(look, this.#publishedAt());
  });
  readonly since = computed(() =>
    this.hasNews() ? this.#look()?.seenAt : this.#look()?.seenBefore,
  );

  async look(): Promise<void> {
    await this.#start;
    const look = this.#look();
    if (look) this.#remember(finishLook(look, this.#publishedAt()));
  }

  async #recall(): Promise<void> {
    const [site, publishPage] = await Promise.all([
      this.#files.readSite(),
      this.#files.findPublishPage(),
    ]);
    if (!site || publishPage) return;
    this.#publishedAt.set(site.publishedAt);
    this.#remember(startLook(this.#read(), site.publishedAt));
  }

  #read(): Look | undefined {
    try {
      return readLook(localStorage.getItem(this.#key()));
    } catch {
      return undefined;
    }
  }

  #remember(look: Look): void {
    this.#look.set(look);
    try {
      localStorage.setItem(this.#key(), JSON.stringify(look));
    } catch {
      // A browser that stores nothing still shows the list, only without what is new.
    }
  }

  #key(): string {
    return lastLookKey + new URL('.', document.baseURI).pathname;
  }
}
