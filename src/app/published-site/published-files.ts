import { Injectable } from '@angular/core';
import { previewCache, previewFile, siteFile } from './constants';
import { Preview, PublishedSite } from './models';

const findInPreview = async (path: string): Promise<Response | undefined> => {
  if (!('caches' in globalThis)) return undefined;
  // It is refused where the visitor has blocked storage, and there is no preview then.
  try {
    return await caches.match(path, { cacheName: previewCache });
  } catch {
    return undefined;
  }
};

// The files of the owner, beside the viewer on their site. On aner.app they are the ones being
// previewed, which never left the browser.
@Injectable({ providedIn: 'root' })
export class PublishedFiles {
  #site: Promise<PublishedSite | undefined> | undefined;

  readSite(): Promise<PublishedSite | undefined> {
    this.#site ??= this.#fetch(siteFile, 'no-cache').then((answer) => answer?.json());
    return this.#site;
  }

  // The preview has none, because they are first written when the file is downloaded.
  async hasPersonPages(): Promise<boolean> {
    return !!(await this.readSite())?.allowsSearch && !(await findInPreview(siteFile));
  }

  async findPublishPage(): Promise<string | undefined> {
    const preview: Preview | undefined = await (await findInPreview(previewFile))?.json();
    return preview?.page;
  }

  async read(path: string): Promise<Blob | undefined> {
    return (await this.#fetch(path))?.blob();
  }

  async #fetch(path: string, cache?: RequestCache): Promise<Response | undefined> {
    const answer = (await findInPreview(path)) ?? (await fetch(path, { cache }));
    return answer.ok ? answer : undefined;
  }
}
