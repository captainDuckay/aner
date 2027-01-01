export interface ZipFile {
  readonly name: string;
  readonly content: Blob;
  readonly checksum: number;
  // The same content made smaller, when it was worth it.
  readonly deflated?: Blob;
}

export interface ZipEntry {
  readonly name: string;
  readonly size: number;
  readonly checksum: number;
  read(): Promise<Blob>;
}
