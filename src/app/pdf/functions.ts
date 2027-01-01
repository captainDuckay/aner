import type { PDFPageProxy } from 'pdfjs-dist';
import { version } from 'pdfjs-dist/package.json';
import { mostPixels, pdfFolder } from './constants';
import { PdfFile, PdfPage } from './models';
import { PdfLibrary } from './types';

// The version keeps files of two releases apart, which would not work together.
const addressOf = (file: string): string =>
  new URL(`${pdfFolder}${file}?${version}`, document.baseURI).href;

// The library is as large as the rest of Aner. It is no part of the code, so nobody fetches it before
// they open a document, and a published website does not have to hold it.
const loadLibrary = async (): Promise<PdfLibrary> => {
  const library = (await import(addressOf('pdf.min.mjs'))) as PdfLibrary;
  library.GlobalWorkerOptions.workerSrc = addressOf('pdf.worker.min.mjs');
  return library;
};

const folders = { cMapUrl: 'cmaps/', standardFontDataUrl: 'fonts/', wasmUrl: 'wasm/' } as const;

class ExtraFiles {
  async fetch({ kind, filename }: { kind: keyof typeof folders; filename: string }) {
    const answer = await fetch(addressOf(folders[kind] + filename));
    if (!answer.ok) throw new Error(`${filename} could not be fetched`);
    return new Uint8Array(await answer.arrayBuffer());
  }
}

export const widthToDraw = (widthPx: number, ratio: number): number =>
  Math.floor(Math.min(widthPx, Math.sqrt(mostPixels / ratio)));

export const openPdf = async (content: Blob): Promise<PdfFile> => {
  const library = await loadLibrary();

  // Reads only the parts that a page needs, so a book of hundreds of pages opens as fast as a letter.
  class PartsOfFile extends library.PDFDataRangeTransport {
    override requestDataRange(begin: number, end: number): void {
      content
        .slice(begin, end)
        .arrayBuffer()
        .then(
          (part) => this.onDataRange(begin, new Uint8Array(part)),
          () => void task.destroy(),
        );
    }
  }

  const task = library.getDocument({
    range: new PartsOfFile(content.size, null),
    disableAutoFetch: true,
    disableStream: true,
    useWorkerFetch: false,
    BinaryDataFactory: ExtraFiles,
    ...folders,
  });
  const close = () => void task.destroy();

  try {
    const pdf = await task.promise;
    let opened: PDFPageProxy | undefined;
    return {
      pageCount: pdf.numPages,
      close,
      openPage: async (number): Promise<PdfPage> => {
        const page = await pdf.getPage(number);
        // A scanned page takes tens of megabytes of memory, so only one is kept.
        if (opened !== page) opened?.cleanup();
        opened = page;
        const { width, height } = page.getViewport({ scale: 1 });
        const ratio = height / width;
        return {
          ratio,
          draw: async (widthPx, abort) => {
            const viewport = page.getViewport({ scale: widthPx / width });
            const canvas = document.createElement('canvas');
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            const drawing = page.render({ canvas, viewport });
            abort.addEventListener('abort', () => drawing.cancel(), { once: true });
            await drawing.promise;
            return canvas;
          },
        };
      },
    };
  } catch (problem) {
    close();
    throw problem;
  }
};
