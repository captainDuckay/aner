import { Injectable, inject } from '@angular/core';
import { PhotoFile, StoredPhoto } from '../photo-archive/models';
import { PhotoArchive } from '../photo-archive/photo-archive';
import { thumbnailName } from '../photos/functions';
import { PublishedFiles } from './published-files';

@Injectable()
export class PublishedPhotos implements Pick<
  PhotoArchive,
  'list' | 'read' | 'readAll' | 'readThumbnail' | 'saveThumbnail' | 'removeOlder'
> {
  readonly #files = inject(PublishedFiles);

  async list(): Promise<readonly string[]> {
    return (await this.#files.readSite())?.photos ?? [];
  }

  async read(_: string, file: string): Promise<StoredPhoto | undefined> {
    const content = await this.#files.read(file);
    return content && { content, checksum: 0 };
  }

  async readAll(): Promise<readonly PhotoFile[]> {
    return [];
  }

  async readThumbnail([, file, crop]: readonly string[]): Promise<Blob | undefined> {
    const thumbnail = (await this.#files.readSite())?.thumbnails[thumbnailName(file, crop)];
    return thumbnail ? this.#files.read(thumbnail) : undefined;
  }

  async saveThumbnail(): Promise<void> {}

  async removeOlder(): Promise<void> {}
}
