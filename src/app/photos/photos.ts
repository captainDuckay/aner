import {
  Injectable,
  computed,
  effect,
  inject,
  linkedSignal,
  resource,
  untracked,
} from '@angular/core';
import { Crop, Media, Person } from '../family-tree/models';
import { PhotoFile, PhotoSource } from '../photo-archive/models';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { listCopies } from '../source-copies/functions';
import { TreeArchive } from '../tree-archive/tree-archive';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeRoute } from '../tree-route/tree-route';
import { unusedForMs } from './constants';
import { canBeKept, createThumbnail, describeCrop, findPortrait, listFiles } from './functions';
import { Picture } from './models';

const noFiles: ReadonlySet<string> = new Set();

@Injectable({ providedIn: 'root' })
export class Photos {
  readonly #archive = inject(PhotoArchive);
  readonly #document = inject(TreeDocument);
  readonly #route = inject(TreeRoute);
  readonly #trees = inject(TreeArchive);

  readonly #files = resource({
    params: () => ({ treeId: this.#route.treeId(), change: this.#trees.lastChange() }),
    loader: async ({ params }) => (params.treeId ? this.#archive.list(params.treeId) : []),
  });
  readonly stored = computed<ReadonlySet<string>>(() =>
    this.#files.hasValue() ? new Set(this.#files.value()) : noFiles,
  );
  readonly missing = computed(() => {
    const stored = this.stored();
    const tree = this.#document.tree();
    if (!tree) return [];
    const wanted = [...tree.people.values()]
      .flatMap(({ media }) => media)
      .concat(listCopies(tree))
      .filter((media) => canBeKept(media) && !stored.has(media.file));
    return [...new Map(wanted.map((media) => [media.file, media])).values()];
  });

  // The photo that is open in large on the page about a person.
  readonly openKey = linkedSignal<string, string | undefined>({
    source: () => [this.#route.treeId(), this.#route.view(), this.#route.personId()].join('/'),
    computation: () => undefined,
  });

  #tidiedTreeId: string | undefined;
  #addresses = new Map<string, Promise<string | undefined>>();
  #thumbnailInProgress: Promise<unknown> = Promise.resolve();

  constructor() {
    effect(() => {
      this.#route.treeId();
      untracked(() => this.#forgetAddresses());
    });
    effect(() => {
      const [treeId, entry, stored] = [this.#route.treeId(), this.#document.entry(), this.stored()];
      const isOpened = treeId !== undefined && entry?.id === treeId && stored.size > 0;
      if (!isOpened || treeId === this.#tidiedTreeId) return;
      this.#tidiedTreeId = treeId;
      untracked(() => void this.#removeUnused(treeId, stored));
    });
  }

  portraitOf(person: Person): Media | undefined {
    const stored = this.stored();
    return stored.size > 0 ? findPortrait(person, (file) => stored.has(file)) : undefined;
  }

  async keep(sources: readonly PhotoSource[], treeId = this.#route.treeId()): Promise<void> {
    if (!treeId) return;
    await this.#archive.save(treeId, sources);
    this.#files.reload();
  }

  async replaceWith(sources: readonly PhotoSource[]): Promise<void> {
    const treeId = this.#route.treeId();
    if (!treeId) return;
    await this.#archive.remove(treeId);
    if (this.#route.treeId() === treeId) this.#forgetAddresses();
    await this.keep(sources, treeId);
  }

  async readAll(treeId = this.#route.treeId()): Promise<readonly PhotoFile[]> {
    return treeId ? this.#archive.readAll(treeId) : [];
  }

  async read(file: string): Promise<Blob | undefined> {
    const treeId = this.#route.treeId();
    return treeId ? (await this.#archive.read(treeId, file))?.content : undefined;
  }

  addressOf(picture: Picture): Promise<string | undefined> {
    const key = JSON.stringify([this.#route.treeId(), picture]);
    const known = this.#addresses.get(key);
    if (known) return known;
    const address = this.#open(picture).then((content) => content && URL.createObjectURL(content));
    this.#addresses.set(key, address);
    return address;
  }

  async #open({ file, crop, isSmall }: Picture): Promise<Blob | undefined> {
    const treeId = this.#route.treeId();
    if (!treeId) return undefined;
    if (!isSmall) return this.read(file);
    const key = [treeId, file, describeCrop(crop)] as const;
    return (await this.#archive.readThumbnail(key)) ?? this.#makeThumbnail(key, crop);
  }

  // One at a time, because a scanned photo can take hundreds of megabytes while it is open.
  #makeThumbnail(
    key: readonly [string, string, string],
    crop: Crop | undefined,
  ): Promise<Blob | undefined> {
    const thumbnail = this.#thumbnailInProgress.then(async () => {
      const [treeId, file] = key;
      const content = (await this.#archive.read(treeId, file))?.content;
      if (!content) return undefined;
      const small = await createThumbnail(content, crop).catch(() => content);
      if (small !== content) void this.#archive.saveThumbnail(key, small).catch(() => undefined);
      return small;
    });
    this.#thumbnailInProgress = thumbnail.catch(() => undefined);
    return thumbnail;
  }

  // A photo that was just added in another tab is not in the tree yet, so only old ones go.
  async #removeUnused(treeId: string, stored: ReadonlySet<string>): Promise<void> {
    const used = new Set(listFiles(this.#document.records()));
    const unused = [...stored].filter((file) => !used.has(file));
    await this.#archive.removeOlder(treeId, unused, Date.now() - unusedForMs);
  }

  #forgetAddresses(): void {
    const addresses = [...this.#addresses.values()];
    this.#addresses = new Map();
    for (const address of addresses) {
      void address.then((url) => url && URL.revokeObjectURL(url));
    }
  }
}
