export interface StoredPhoto {
  readonly content: Blob;
  readonly checksum: number;
  readonly savedAt?: number;
}

export interface PhotoFile extends StoredPhoto {
  readonly file: string;
}

export interface PhotoSource {
  readonly file: string;
  read(): Promise<StoredPhoto>;
}
