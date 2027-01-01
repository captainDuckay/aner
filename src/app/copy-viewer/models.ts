import { Highlight } from '../copy-highlights/models';
import { Size } from '../pan-zoom/models';
import { PdfPage } from '../pdf/models';

export interface ShownPage extends Size {
  readonly address?: string;
  readonly draw?: PdfPage['draw'];
}

export interface NumberedHighlight {
  readonly index: number;
  readonly highlight: Highlight;
}
