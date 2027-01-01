import { boundsOf, viewAround } from '../copy-highlights/functions';
import { Highlight } from '../copy-highlights/types';
import { wholePage } from '../copy-highlights/constants';
import { Bounds, Point, Size } from '../pan-zoom/models';
import { PdfFile } from '../pdf/models';
import { pageWidth } from './constants';
import { NumberedHighlight, ShownPage } from './models';

const shapeOfUnknown = 1;

export const openPicture = async (address: string): Promise<ShownPage> => {
  const picture = new Image();
  picture.src = address;
  await picture.decode();
  // A drawing in SVG can be without a size of its own.
  const ratio = picture.naturalHeight / picture.naturalWidth || shapeOfUnknown;
  return { width: pageWidth, height: pageWidth * ratio, address };
};

export const openPdfPage = async (pdf: PdfFile, page: number): Promise<ShownPage> => {
  const { ratio, draw } = await pdf.openPage(page);
  return { width: pageWidth, height: pageWidth * ratio, draw };
};

export const highlightsOn = (
  highlights: readonly Highlight[],
  page: number,
): readonly NumberedHighlight[] =>
  highlights
    .map((highlight, index) => ({ highlight, index }))
    .filter(({ highlight }) => highlight.page === page);

export const findMiddle = (highlight: Highlight, { width, height }: Size): Point => {
  const box = boundsOf(highlight);
  return {
    x: ((box.left + box.width / 2) / wholePage) * width,
    y: ((box.top + box.height / 2) / wholePage) * height,
  };
};

export const findStartBounds = (highlight: Highlight, { width, height }: Size): Bounds => {
  const view = viewAround(boundsOf(highlight));
  return {
    left: (view.left / wholePage) * width,
    top: (view.top / wholePage) * height,
    width: (view.width / wholePage) * width,
    height: (view.height / wholePage) * height,
  };
};
