import { Component, computed, input } from '@angular/core';
import { MarkedLine } from '../copy-highlights/models';
import { Size } from '../pan-zoom/models';
import { arrowHeadPx, roomForStrokePx } from './constants';
import { arrowTo, boundsAround, curveThrough, toPagePixels } from './functions';

@Component({
  selector: 'svg[app-drawn-line]',
  templateUrl: './drawn-line.html',
  styleUrl: './drawn-line.scss',
  host: {
    '[class.is-arrow]': "mark().shape === 'arrow'",
    '[style.left.px]': 'bounds().left',
    '[style.top.px]': 'bounds().top',
    '[style.width.px]': 'bounds().width',
    '[style.height.px]': 'bounds().height',
    '[attr.viewBox]': 'viewBox()',
    '[style.mask]': 'mask()',
  },
})
export class DrawnLine {
  readonly mark = input.required<MarkedLine>();
  readonly page = input.required<Size>();
  readonly scale = input.required<number>();
  // The address of a picture of the page, which can be seen through where there is writing.
  readonly room = input<string>();

  readonly #points = computed(() => toPagePixels(this.mark().points, this.page()));
  readonly #arrow = computed(() => {
    const points = this.#points();
    return this.mark().shape === 'arrow'
      ? arrowTo(points[0], points[points.length - 1], arrowHeadPx / this.scale())
      : undefined;
  });
  protected readonly bounds = computed(() =>
    boundsAround(this.#points(), roomForStrokePx / this.scale()),
  );
  protected readonly viewBox = computed(() => {
    const { left, top, width, height } = this.bounds();
    return [left, top, width, height].join(' ');
  });
  protected readonly line = computed(() => this.#arrow()?.shaft ?? curveThrough(this.#points()));
  protected readonly mask = computed(() => {
    const [room, { left, top }, { width, height }] = [this.room(), this.bounds(), this.page()];
    return room && this.mark().shape === 'underline'
      ? `url("${room}") ${-left}px ${-top}px / ${width}px ${height}px no-repeat`
      : undefined;
  });
  protected readonly head = computed(() => this.#arrow()?.head ?? '');
}
