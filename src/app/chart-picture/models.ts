export interface PictureSize {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
}

export interface TextLine {
  readonly text: string;
  readonly box: DOMRect;
}
