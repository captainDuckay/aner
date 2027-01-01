import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { wholePage } from '../copy-highlights/constants';
import { moveLine, moveLineWithKey, movePoint } from '../copy-highlights/functions';
import { HighlightedLine } from '../copy-highlights/types';
import { DrawnLine } from '../drawn-line/drawn-line';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { dragThresholdPx } from '../pan-zoom/constants';
import { Size } from '../pan-zoom/models';
import { LineHandle } from './models';

@Component({
  selector: 'app-copy-line',
  imports: [DrawnLine, Translate],
  templateUrl: './copy-line.html',
  styleUrl: './copy-line.scss',
  host: { '[class.is-selected]': 'isSelected()' },
})
export class CopyLine {
  readonly highlight = input.required<HighlightedLine>();
  readonly number = input.required<number>();
  readonly page = input.required<Size>();
  readonly scale = input.required<number>();
  readonly room = input<string>();
  readonly light = input(0);
  readonly isSelected = input(false);
  readonly canEdit = input(false);
  readonly choose = output();
  readonly move = output<HighlightedLine>();
  readonly remove = output();

  readonly #element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly line = viewChild.required('line', { read: ElementRef<SVGSVGElement> });
  #drag:
    | {
        readonly pointer: PointerEvent;
        readonly line: HighlightedLine;
        readonly index: number | undefined;
      }
    | undefined;

  protected readonly label = computed(() =>
    translate('copyViewer.highlightNumber', { number: this.number() }),
  );
  protected readonly canMove = computed(() => this.canEdit() && this.isSelected());
  // Dragging and holding a key down move it many times, and count as one change at the end.
  // What was saved before can arrive while it is moved again, and should not undo that.
  #isHoldingKey = false;
  protected readonly shown = linkedSignal<HighlightedLine, HighlightedLine>({
    source: this.highlight,
    computation: (saved, before) =>
      before && (this.#isHoldingKey || this.#drag) ? before.value : saved,
  });
  protected readonly handles = computed<readonly LineHandle[]>(() => {
    const { points } = this.shown();
    return this.canMove()
      ? points.map(({ x, y }, index) => ({
          x,
          y,
          index,
          name: index === points.length - 1 ? 'end' : String(index),
        }))
      : [];
  });

  constructor() {
    afterRenderEffect(() => {
      if (this.isSelected()) this.line().nativeElement.focus({ preventScroll: true });
    });
  }

  protected onKeydown(event: KeyboardEvent, index?: number): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const isOnLine = index === undefined;
    if (isOnLine && ['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      this.choose.emit();
      return;
    }
    if (!this.canEdit()) return;
    const isRemoving = isOnLine && ['Delete', 'Backspace'].includes(event.key);
    // The end can pass other points and leave them out before its dot is drawn again.
    const end = this.shown().points.length - 1;
    const point = isOnLine ? (event.shiftKey ? end : undefined) : Math.min(index, end);
    const moved = moveLineWithKey(this.shown(), event.key, point);
    if (!isRemoving && !moved) return;
    event.preventDefault();
    event.stopPropagation();
    this.#isHoldingKey = moved !== undefined;
    if (moved) this.shown.set(moved);
    else this.remove.emit();
  }

  protected startMoving(event: PointerEvent, index?: number): void {
    if (!this.canMove() || event.button !== 0 || !event.isPrimary) return;
    event.stopPropagation();
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    this.#drag = { pointer: event, line: this.shown(), index };
  }

  protected continueMoving(event: PointerEvent): void {
    if (!this.#drag || !event.isPrimary) return;
    const { pointer, line, index } = this.#drag;
    const [across, down] = [event.clientX - pointer.clientX, event.clientY - pointer.clientY];
    const isStill = this.shown() === this.highlight();
    if (isStill && Math.hypot(across, down) < dragThresholdPx) return;
    const { width, height } = this.#element.getBoundingClientRect();
    const by = { x: (across / width) * wholePage, y: (down / height) * wholePage };
    if (index === undefined) {
      this.shown.set(moveLine(line, by));
      return;
    }
    const { x, y } = line.points[index];
    this.shown.set(movePoint(line, index, { x: x + by.x, y: y + by.y }));
  }

  protected letGo({ isPrimary }: PointerEvent): void {
    if (isPrimary) this.#finishMoving();
  }

  // Pressing a dot takes the focus from the line, which should not end the drag that starts there.
  protected finishKeys(): void {
    if (!this.#drag) this.#finishMoving();
  }

  protected cancelMoving({ isPrimary }: PointerEvent): void {
    if (!isPrimary) return;
    this.#drag = undefined;
    this.shown.set(this.highlight());
  }

  #finishMoving(): void {
    this.#drag = undefined;
    this.#isHoldingKey = false;
    if (this.shown() !== this.highlight()) this.move.emit(this.shown());
  }
}
