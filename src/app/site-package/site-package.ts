import { Injectable, inject, signal } from '@angular/core';
import { buildFamilyTree } from '../family-tree/functions';
import { offerDownload } from '../file-access/functions';
import { writeGedcom } from '../gedcom/functions';
import { describeSite, writePersonPages } from '../person-pages/functions';
import { PhotoFile, StoredPhoto } from '../photo-archive/models';
import { createThumbnail, listFiles, redrawPhoto } from '../photos/functions';
import { Photos } from '../photos/photos';
import { previewCache, previewFile, siteFormat } from '../published-site/constants';
import { Preview } from '../published-site/models';
import { PublicTree } from '../publishing/models';
import { moveFiles } from '../tree-package/functions';
import { checksumOf, writeZip } from '../zip/functions';
import { packageName, photosFolder, viewerFolder } from './constants';
import { listContents, listPhotos } from './functions';
import { PreparedSite, PublicPhoto, SiteChoices, SiteFile } from './models';

interface DrawnPhoto {
  readonly large: Blob;
  readonly small: ReadonlyMap<string, Blob>;
}

@Injectable()
export class SitePackage {
  readonly #photos = inject(Photos);
  readonly #photosLeft = signal(0);
  readonly photosLeft = this.#photosLeft.asReadonly();
  #drawn = new WeakMap<StoredPhoto['content'], DrawnPhoto>();
  #stored: Promise<ReadonlyMap<string, PhotoFile>> | undefined;

  async prepare(
    tree: PublicTree,
    { title, allowsSearch }: SiteChoices,
    abort: AbortSignal,
  ): Promise<PreparedSite> {
    const places = new Map(
      tree.photoFiles.map((file, index) => [file, `${photosFolder}/${index + 1}.jpg`]),
    );
    const { people, families } = buildFamilyTree(tree.records);
    const wanted = listPhotos(
      [...people.values(), ...families.values()].flatMap(({ media }) => media),
    );
    const photos: SiteFile[] = [];
    const thumbnails: Record<string, string> = {};
    this.#photosLeft.set(wanted.length);
    for (const photo of wanted) {
      abort.throwIfAborted();
      const drawn = await this.#draw(photo);
      const place = places.get(photo.file);
      this.#photosLeft.update((count) => count - 1);
      if (!drawn || !place) continue;
      photos.push({ path: place, content: drawn.large });
      for (const [index, { name }] of photo.crops.entries()) {
        const content = drawn.small.get(name);
        if (!content) continue;
        const path = place.replace('.jpg', `-small-${index + 1}.jpg`);
        thumbnails[name.replace(photo.file, place)] = path;
        photos.push({ path, content });
      }
    }
    const records = tree.records.map((record) => moveFiles(record, places));
    const published = buildFamilyTree(records);
    return {
      tree: published,
      site: {
        format: siteFormat,
        allowsSearch,
        title,
        description: describeSite(published, title),
        publishedAt: Date.now(),
        gedcom: writeGedcom(records),
        photos: listFiles(tree.records).flatMap((file) => places.get(file) ?? []),
        thumbnails,
      },
      photos,
    };
  }

  async preview(prepared: PreparedSite, preview: Preview): Promise<void> {
    await this.forgetPreview();
    const cache = await caches.open(previewCache);
    await Promise.all(
      listContents(prepared).map(({ path, content }) =>
        cache.put(viewerFolder + path, new Response(content)),
      ),
    );
    await cache.put(viewerFolder + previewFile, Response.json(preview));
  }

  async readPreview(): Promise<Preview | undefined> {
    return (await caches.match(viewerFolder + previewFile, { cacheName: previewCache }))?.json();
  }

  async forgetPreview(): Promise<void> {
    await caches.delete(previewCache);
  }

  async download(prepared: PreparedSite): Promise<void> {
    const { site, tree } = prepared;
    const pages = site.allowsSearch
      ? writePersonPages({ tree, title: site.title, thumbnails: site.thumbnails })
      : [];
    const contents: readonly SiteFile[] = [
      ...listContents(prepared),
      ...pages.map(({ path, text }) => ({ path, content: new Blob([text]) })),
    ];
    const files = await Promise.all(
      contents.map(async ({ path, content }) => ({
        name: path,
        content,
        checksum: await checksumOf(content),
      })),
    );
    offerDownload(packageName, writeZip(files, new Date()));
  }

  async #draw({ file, crops }: PublicPhoto): Promise<DrawnPhoto | undefined> {
    this.#stored ??= this.#photos
      .readAll()
      .then((photos) => new Map(photos.map((photo) => [photo.file, photo])));
    const content = (await this.#stored).get(file)?.content;
    if (!content) return undefined;
    const known = this.#drawn.get(content);
    if (known) return known;
    try {
      const small = new Map<string, Blob>();
      for (const { name, crop } of crops) small.set(name, await createThumbnail(content, crop));
      const drawn = { large: await redrawPhoto(content), small };
      this.#drawn.set(content, drawn);
      return drawn;
    } catch {
      return undefined;
    }
  }
}
