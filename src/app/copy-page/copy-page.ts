import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CopyHighlight } from '../copy-highlight/copy-highlight';
import { wholePage } from '../copy-highlights/constants';
import { boxBetween } from '../copy-highlights/functions';
import { HighlightShape } from '../copy-highlights/types';
import { NumberedHighlight, ShownPage } from '../copy-viewer/models';
import { Bounds, Point } from '../pan-zoom/models';
import { widthToDraw } from '../pdf/functions';

@Component({
  selector: 'app-copy-page',
  imports: [CopyHighlight],
  templateUrl: './copy-page.html',
  styleUrl: './copy-page.scss',
  host: {
    '[style.width.px]': 'page().width',
    '[style.height.px]': 'page().height',
  },
})
export class CopyPage {
  readonly page = input.required<ShownPage>();
  readonly scale = input.required<number>();
  readonly highlights = input.required<readonly NumberedHighlight[]>();
  readonly tool = input<HighlightShape>();
  readonly canEdit = input(false);
  readonly selected = model<number>();
  readonly draw = output<Bounds>();
  readonly move = output<NumberedHighlight>();
  readonly remove = output<number>();
  readonly fail = output();

  readonly #element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly paper = viewChild<ElementRef<HTMLElement>>('paper');
  protected readonly stroke = signal<{ readonly start: Point; readonly end: Point } | undefined>(
    undefined,
  );
  protected readonly drawn = computed(() => {
    const stroke = this.stroke();
    return stroke && boxBetween(stroke.start, stroke.end);
  });

  // Draws the page again only when it is twice as large, and not for every step on the way.
  readonly #widthPx = computed(() => {
    const sharpness = this.scale() * devicePixelRatio;
    const { width, height } = this.page();
    return widthToDraw(width * 2 ** Math.max(0, Math.ceil(Math.log2(sharpness))), height / width);
  });

  constructor() {
    afterRenderEffect((onCleanup) => {
      const [{ draw }, paper, widthPx] = [this.page(), this.paper(), this.#widthPx()];
      if (!draw || !paper) return;
      const abort = new AbortController();
      onCleanup(() => abort.abort());
      draw(widthPx, abort.signal).then(
        (canvas) => {
          if (abort.signal.aborted) return;
          canvas.style.width = '100%';
          paper.nativeElement.replaceChildren(canvas);
        },
        () => {
          if (!abort.signal.aborted) this.fail.emit();
        },
      );
    });
  }

  protected startDrawing(event: PointerEvent): void {
    event.stopPropagation();
    if (event.button !== 0 || !event.isPrimary) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    const start = this.#pointOf(event);
    this.stroke.set({ start, end: start });
  }

  protected continueDrawing(event: PointerEvent): void {
    if (!event.isPrimary) return;
    const end = this.#pointOf(event);
    this.stroke.update((stroke) => stroke && { start: stroke.start, end });
  }

  protected finishDrawing(): void {
    const drawn = this.drawn();
    this.stroke.set(undefined);
    if (drawn) this.draw.emit(drawn);
  }

  #pointOf({ clientX, clientY }: PointerEvent): Point {
    const { left, top, width, height } = this.#element.getBoundingClientRect();
    return {
      x: ((clientX - left) / width) * wholePage,
      y: ((clientY - top) / height) * wholePage,
    };
  }
}
