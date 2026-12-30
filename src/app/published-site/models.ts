export interface PublishedSite {
  readonly title: string;
  readonly publishedAt: number;
  readonly gedcom: string;
  readonly photos: readonly string[];
  readonly thumbnails: Readonly<Record<string, string>>;
}
