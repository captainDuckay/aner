export interface PhotoIdentity {
  readonly checksum: number;
  readonly size: number;
}

export interface StoredPhoto {
  readonly content: Blob;
  readonly checksum: number;
  readonly savedAt?: number;
  // When this blob is a packed AVIF copy from a backup, keeps the original file's identity so
  // tree comparisons and linked-file reloads still recognize it as the same picture.
  readonly original?: PhotoIdentity;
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
