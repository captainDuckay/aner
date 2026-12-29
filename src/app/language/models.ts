export type TextValues = Readonly<Record<string, string | number | undefined>>;

export interface CountedText {
  readonly one: string;
  readonly other: string;
}
