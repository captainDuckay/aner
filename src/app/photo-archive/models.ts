export interface StoredPhoto {
  readonly content: Blob;
  readonly checksum: number;
  readonly savedAt?: number;
}

export interface PackedFile {
  readonly bytes: ArrayBuffer;
  readonly type: string;
}

export interface KeptPhoto extends Omit<StoredPhoto, 'content'> {
  readonly content: Blob | PackedFile;
}

export interface PhotoFile extends StoredPhoto {
  readonly file: string;
}

export interface PhotoSource {
  readonly file: string;
  // Nothing when the photo is there but cannot be read.
  read(): Promise<StoredPhoto | undefined>;
}
