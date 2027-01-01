export interface PdfPage {
  // The height when the width is 1.
  readonly ratio: number;
  readonly draw: (widthPx: number, abort: AbortSignal) => Promise<HTMLCanvasElement>;
}

export interface PdfFile {
  readonly pageCount: number;
  readonly openPage: (page: number) => Promise<PdfPage>;
  readonly close: () => void;
}
