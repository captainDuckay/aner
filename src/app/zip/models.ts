export interface ZipFile {
  readonly name: string;
  readonly content: Blob;
  readonly checksum: number;
}

export interface ZipEntry {
  readonly name: string;
  readonly size: number;
  readonly checksum: number;
  read(): Promise<Blob>;
}
