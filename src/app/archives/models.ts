export interface Archive {
  readonly name: string;
  readonly url: string;
  readonly holds: string;
}

export interface Country {
  readonly name: string;
  readonly placeNames: readonly string[];
  readonly regionEnding?: string;
  readonly archives: readonly Archive[];
}
