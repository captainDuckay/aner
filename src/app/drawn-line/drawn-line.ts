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
  },
})
export class DrawnLine {
  readonly mark = input.required<MarkedLine>();
  readonly page = input.required<Size>();
  readonly scale = input.required<number>();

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
  protected readonly head = computed(() => this.#arrow()?.head ?? '');
}
