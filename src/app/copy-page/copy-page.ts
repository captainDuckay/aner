import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CopyHighlight } from '../copy-highlight/copy-highlight';
import { wholePage } from '../copy-highlights/constants';
import { boxBetween, isLine, isLongEnough } from '../copy-highlights/functions';
import { HighlightShape, Mark } from '../copy-highlights/types';
import { CopyLine } from '../copy-line/copy-line';
import { NumberedHighlight, ShownPage } from '../copy-viewer/models';
import { DrawnLine } from '../drawn-line/drawn-line';
import { Point } from '../pan-zoom/models';
import { widthToDraw } from '../pdf/functions';
import { chooseClearer, drawAgain, drawRoom, findWriting, steadyOn } from './functions';
import { PageSource } from './types';

@Component({
  selector: 'app-copy-page',
  imports: [CopyHighlight, CopyLine, DrawnLine],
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
  readonly draw = output<Mark>();
  readonly move = output<NumberedHighlight>();
  readonly remove = output<number>();
  readonly fail = output();

  readonly #element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly paper = viewChild<ElementRef<HTMLElement>>('paper');
  protected readonly picture = viewChild<ElementRef<HTMLImageElement>>('picture');
  protected readonly stroke = signal<readonly Point[]>([]);
  protected readonly drawn = computed<Mark | undefined>(() => {
    const [shape, stroke] = [this.tool(), this.stroke()];
    const [start, end] = [stroke.at(0), stroke.at(-1)];
    if (!shape || !start || !end) return undefined;
    if (shape === 'box' || shape === 'circle') {
      const box = boxBetween(start, end);
      return box && { shape, ...box };
    }
    const points = shape === 'arrow' ? [start, end] : stroke;
    return isLongEnough(points) ? { shape, points } : undefined;
  });
  protected readonly drawnArea = computed(() => {
    const drawn = this.drawn();
    return drawn && !isLine(drawn) ? drawn : undefined;
  });
  protected readonly drawnLine = computed(() => {
    const drawn = this.drawn();
    return drawn && isLine(drawn) ? drawn : undefined;
  });
  protected readonly isLine = isLine;
  // What the page looks like, as soon as there is something to see.
  readonly #source = linkedSignal<ShownPage, PageSource | undefined>({
    source: this.page,
    computation: () => undefined,
  });
  readonly #hasUnderline = computed(() =>
    this.highlights().some(({ highlight }) => highlight.shape === 'underline'),
  );
  readonly #roomPicture = resource({
    params: () => {
      const source = this.#source();
      return source && this.#hasUnderline() ? { source, page: untracked(this.page) } : undefined;
    },
    loader: ({ params: { source, page } }) => drawRoom(source, page),
  });
  protected readonly room = signal<string | undefined>(undefined);

  // Draws the page again only when it is twice as large, and not for every step on the way.
  readonly #widthPx = computed(() => {
    const sharpness = this.scale() * devicePixelRatio;
    const { width, height } = this.page();
    return widthToDraw(width * 2 ** Math.max(0, Math.ceil(Math.log2(sharpness))), height / width);
  });

  constructor() {
    effect((onCleanup) => {
      const picture = this.#roomPicture.hasValue() ? this.#roomPicture.value() : undefined;
      const address = picture && URL.createObjectURL(picture);
      this.room.set(address);
      onCleanup(() => address && URL.revokeObjectURL(address));
    });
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
          this.showSource(canvas);
        },
        () => {
          if (!abort.signal.aborted) this.fail.emit();
        },
      );
    });
  }

  // Finds the writing again, close to where a line is now.
  findWritingAt(points: readonly Point[]): readonly Point[] | undefined {
    return this.#findWriting(drawAgain(this.page(), points));
  }

  protected showSource(source: PageSource): void {
    this.#source.update((before) => chooseClearer(before, source, this.page()));
  }

  protected startDrawing(event: PointerEvent): void {
    event.stopPropagation();
    if (event.button !== 0 || !event.isPrimary) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.stroke.set([this.#pointOf(event)]);
  }

  protected continueDrawing(event: PointerEvent): void {
    if (!event.isPrimary) return;
    const point = this.#pointOf(event);
    this.stroke.update((stroke) => (stroke.length > 0 ? [...stroke, point] : stroke));
  }

  protected finishDrawing(): void {
    const drawn = this.drawn();
    this.stroke.set([]);
    if (!drawn) return;
    if (drawn.shape !== 'underline') {
      this.draw.emit(drawn);
      return;
    }
    const points = this.#findWriting(drawn.points) ?? steadyOn(this.page(), drawn.points);
    this.draw.emit({ ...drawn, points });
  }

  #findWriting(stroke: readonly Point[]): readonly Point[] | undefined {
    const source =
      this.picture()?.nativeElement ?? this.paper()?.nativeElement.querySelector('canvas');
    return findWriting(source ?? undefined, this.page(), this.scale(), stroke);
  }

  #pointOf({ clientX, clientY }: PointerEvent): Point {
    const { left, top, width, height } = this.#element.getBoundingClientRect();
    return {
      x: ((clientX - left) / width) * wholePage,
      y: ((clientY - top) / height) * wholePage,
    };
  }
}
