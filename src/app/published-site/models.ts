export interface PublishedSite {
  readonly format: number;
  readonly allowsSearch: boolean;
  readonly description: string;
  readonly title: string;
  readonly publishedAt: number;
  readonly gedcom: string;
  readonly photos: readonly string[];
  readonly thumbnails: Readonly<Record<string, string>>;
}
