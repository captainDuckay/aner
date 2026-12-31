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
  readonly includesAdditions: boolean;
  readonly includesCopies: boolean;
  readonly allowsSearch: boolean;
}

export interface Preview {
  readonly page: string;
  readonly form: PublishingForm;
}

// The versions someone has seen, as the time they were published.
export interface Look {
  readonly seenAt: number;
  readonly seenBefore?: number;
}
