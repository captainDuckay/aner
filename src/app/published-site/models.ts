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

export interface PublishingForm {
  readonly host: 'docker' | 'finished';
  readonly address: string;
  readonly title: string;
  readonly includesNotes: boolean;
  readonly includesPhotos: boolean;
  readonly allowsSearch: boolean;
}

export interface Preview {
  readonly page: string;
  readonly form: PublishingForm;
}
