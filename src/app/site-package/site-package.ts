import { Injectable, inject, signal } from '@angular/core';
import { buildFamilyTree } from '../family-tree/functions';
import { offerDownload } from '../file-access/functions';
import { writeGedcom } from '../gedcom/functions';
import { fileList, frontPage } from '../finished-site/constants';
import { finishSite } from '../finished-site/functions';
import { unknownAddress } from '../person-pages/constants';
import { describeSite, writePersonPages } from '../person-pages/functions';
import { PhotoFile, StoredPhoto } from '../photo-archive/models';
import { createThumbnail, listFiles, redrawPhoto } from '../photos/functions';
import { Photos } from '../photos/photos';
import { previewCache, previewFile, siteFormat } from '../published-site/constants';
import { Preview } from '../published-site/models';
import { PublicTree } from '../publishing/models';
import { moveFiles } from '../tree-package/functions';
import { listCopies } from '../source-copies/functions';
import { checksumOf, writeZip } from '../zip/functions';
import { packageName, photosFolder, viewerFolder, websiteName } from './constants';
import { listContents, listPhotos, toFile } from './functions';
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
    const publicTree = buildFamilyTree(tree.records);
    const { people, families } = publicTree;
    const wanted = listPhotos([
      ...[...people.values(), ...families.values()].flatMap(({ media }) => media),
      ...listCopies(publicTree),
    ]);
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
    await this.rememberChoices(preview);
  }

  async readPreview(): Promise<Preview | undefined> {
    return (await caches.match(viewerFolder + previewFile, { cacheName: previewCache }))?.json();
  }

  async forgetPreview(): Promise<void> {
    await caches.delete(previewCache);
  }

  async rememberChoices(preview: Preview): Promise<void> {
    const cache = await caches.open(previewCache);
    await cache.put(viewerFolder + previewFile, Response.json(preview));
  }

  async downloadForDocker(prepared: PreparedSite): Promise<void> {
    await this.#pack(packageName, [
      ...listContents(prepared),
      ...this.#writePages(prepared, unknownAddress),
    ]);
  }

  // Everything a host needs to show the website, and how many files that is.
  async downloadWebsite(prepared: PreparedSite, address: string | undefined): Promise<number> {
    const { site } = prepared;
    const personPages = this.#writePages(prepared, address);
    const viewer = await this.#fetchViewer();
    const page = await viewer.find(({ path }) => path === frontPage)?.content.text();
    if (!page) throw new Error('The viewer has no front page');
    const finished = finishSite({
      site,
      address,
      page,
      personPages: personPages.map(({ path }) => path),
    });
    const files = [
      ...viewer.filter(({ path }) => path !== frontPage),
      ...finished.map(toFile),
      ...listContents(prepared),
      ...personPages,
    ];
    await this.#pack(websiteName, files);
    return files.length;
  }

  #writePages({ site, tree }: PreparedSite, address: string | undefined): readonly SiteFile[] {
    const { title, thumbnails, allowsSearch } = site;
    return allowsSearch ? writePersonPages({ tree, title, address, thumbnails }).map(toFile) : [];
  }

  async #fetchViewer(): Promise<readonly SiteFile[]> {
    const read = async (path: string): Promise<Response> => {
      const answer = await fetch(path, { cache: 'no-cache' });
      if (!answer.ok) throw new Error(`${path} could not be fetched`);
      return answer;
    };
    const paths: readonly string[] = await (await read(viewerFolder + fileList)).json();
    return Promise.all(
      paths.map(async (path) => ({
        path: path.replace(viewerFolder, ''),
        content: await (await read(path)).blob(),
      })),
    );
  }

  async #pack(name: string, contents: readonly SiteFile[]): Promise<void> {
    const files = await Promise.all(
      contents.map(async ({ path, content }) => ({
        name: path,
        content,
        checksum: await checksumOf(content),
      })),
    );
    offerDownload(name, writeZip(files, new Date()));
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
