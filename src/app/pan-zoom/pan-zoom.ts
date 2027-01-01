import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  untracked,
} from '@angular/core';
import { MsrAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/add';
import { MsrFitScreenIconComponent } from '@captains-chest/material-symbols-rounded-icons/fit-screen';
import { MsrImageIconComponent } from '@captains-chest/material-symbols-rounded-icons/image';
import { MsrPrintIconComponent } from '@captains-chest/material-symbols-rounded-icons/print';
import { MsrRemoveIconComponent } from '@captains-chest/material-symbols-rounded-icons/remove';
import { canShare, offerDownload, shareFile } from '../file-access/functions';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { Notices } from '../notices/notices';
import { fileNameFor } from '../tree-archive/functions';
import {
  chartLimits,
  dragThresholdPx,
  keyboardPanPx,
  revealMarginPx,
  smallestReadableScale,
  wheelZoomRate,
  zoomStep,
} from './constants';
import {
  describeGesture,
  fitView,
  isSameSize,
  pinch,
  revealBox,
  revealPoint,
  startView,
  zoomAt,
} from './functions';
import { Bounds, Gesture, Point, Size, View } from './models';

@Component({
  selector: 'app-pan-zoom',
  imports: [
    MsrAddIconComponent,
    MsrFitScreenIconComponent,
    MsrImageIconComponent,
    MsrPrintIconComponent,
    MsrRemoveIconComponent,
    Translate,
  ],
  templateUrl: './pan-zoom.html',
  styleUrl: './pan-zoom.scss',
  host: {
    tabindex: '0',
    role: 'group',
    '[attr.aria-label]': 'label()',
    '(wheel)': 'onWheel($event)',
    '(pointerdown)': 'onPointerDown($event)',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerup)': 'onPointerUp($event)',
    '(pointercancel)': 'onPointerUp($event)',
    '[style.--print-left.px]': 'bounds().left',
    '[style.--print-top.px]': 'bounds().top',
    '[style.--print-width.px]': 'bounds().width',
    '[style.--print-height.px]': 'bounds().height',
    '(keydown)': 'onKeydown($event)',
    '(focusin)': 'followFocus($event)',
    '(window:beforeprint)': 'fitPaper()',
    '(window:afterprint)': 'releasePaper()',
  },
})
export class PanZoom {
  readonly bounds = input.required<Bounds>();
  readonly anchor = input<Point>({ x: 0.5, y: 0.5 });
  readonly viewKey = input.required<string>();
  readonly target = input<Point>();
  readonly targetKey = input<string>();
  readonly revealMargin = input(revealMarginPx);
  readonly smallestStartScale = input(smallestReadableScale);
  readonly startBounds = input<Bounds>();
  readonly limits = input(chartLimits);
  // Shows the same again when there is more or less room, until someone moves away from it.
  readonly keepsView = input(false);
  readonly isChart = input(true);
  readonly pictureName = input<string>();
  readonly label = input(translate('panZoom.chartDragToMovePinch'));

  protected readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  protected readonly isGliding = signal(false);
  protected readonly transform = computed(() => {
    const { x, y, scale } = this.#view();
    return `translate(${x}px, ${y}px) scale(${scale})`;
  });
  readonly scale = computed(() => this.#view().scale);
  protected readonly zoomPercent = computed(() => `${Math.round(this.scale() * 100)}%`);

  readonly #notices = inject(Notices);
  readonly #element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly #view = signal<View>({ x: 0, y: 0, scale: 1 });
  readonly #viewport = signal<Size | undefined>(undefined, { equal: isSameSize });
  readonly #isMeasured = computed(() => this.#viewport() !== undefined);
  readonly #paper = document.createElement('style');
  readonly #pointers = new Map<number, Point>();
  #findRestingView: ((viewport: Size) => View) | undefined;
  #isDragging = false;
  #dragStart: { readonly pointer: Point; readonly view: View } | undefined;

  constructor() {
    const observer = new ResizeObserver(() => this.#measure());
    afterNextRender({
      read: () => {
        this.#measure();
        observer.observe(this.#element);
      },
    });
    inject(DestroyRef).onDestroy(() => observer.disconnect());

    effect(() => {
      this.viewKey();
      if (this.#isMeasured()) untracked(() => this.#showStart());
    });
    effect(() => {
      const viewport = this.#viewport();
      if (viewport && this.keepsView()) untracked(() => this.#restAgain(viewport));
    });
    effect(() => {
      const [key, viewport] = [this.targetKey(), this.#viewport()];
      const target = untracked(this.target);
      if (key && viewport && target) untracked(() => this.#reveal(target, viewport));
    });
  }

  fit(): void {
    const viewport = this.#viewport();
    if (!viewport) return;
    const findView = (room: Size): View => fitView(this.bounds(), room, this.limits());
    this.#glideTo(findView(viewport));
    this.#findRestingView = findView;
  }

  holdStill(before: Point, after: Point): void {
    this.#moveTo(({ x, y, scale }) => ({
      scale,
      x: x + (before.x - after.x) * scale,
      y: y + (before.y - after.y) * scale,
    }));
  }

  protected zoomBy(direction: 1 | -1): void {
    const { width, height } = this.#viewport() ?? { width: 0, height: 0 };
    const centre = { x: width / 2, y: height / 2 };
    this.#glideTo(zoomAt(this.#view(), centre, zoomStep ** direction, this.limits()));
  }

  protected onWheel(event: WheelEvent): void {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      const { left, top } = this.#element.getBoundingClientRect();
      const pointer = { x: event.clientX - left, y: event.clientY - top };
      const factor = Math.exp(-event.deltaY * wheelZoomRate);
      this.#moveTo((view) => zoomAt(view, pointer, factor, this.limits()));
      return;
    }
    const [deltaX, deltaY] =
      event.shiftKey && !event.deltaX ? [event.deltaY, 0] : [event.deltaX, event.deltaY];
    this.#panBy(-deltaX, -deltaY);
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    this.#pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.#startDrag();
  }

  protected onPointerMove(event: PointerEvent): void {
    if (!this.#pointers.has(event.pointerId)) return;
    const before = this.#gesture();
    this.#pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = this.#gesture();
    if (this.#pointers.size > 1) {
      this.#capture(event.pointerId);
      this.#moveTo((view) => pinch(view, before, after, this.limits()));
      return;
    }
    if (!this.#dragStart) return;
    const { pointer, view } = this.#dragStart;
    const [deltaX, deltaY] = [event.clientX - pointer.x, event.clientY - pointer.y];
    if (!this.#isDragging) {
      if (Math.hypot(deltaX, deltaY) < dragThresholdPx) return;
      this.#capture(event.pointerId);
    }
    this.#moveTo(() => ({ ...view, x: view.x + deltaX, y: view.y + deltaY }));
  }

  protected onPointerUp({ pointerId }: PointerEvent): void {
    this.#pointers.delete(pointerId);
    if (this.#pointers.size > 0) this.#startDrag();
    else {
      this.#dragStart = undefined;
      this.#isDragging = false;
    }
  }

  protected async savePicture(): Promise<void> {
    const { drawPicture, isReadableAsPicture } = await import('../chart-picture/functions');
    if (!isReadableAsPicture(this.bounds())) {
      this.#notices.show(translate('panZoom.tooLargeForPicture'), translate('panZoom.print'), () =>
        this.print(),
      );
      return;
    }
    const picture = await drawPicture(this.#element, this.stage().nativeElement, this.bounds());
    const name = fileNameFor(this.pictureName() ?? '', '.png');
    const file = new File([picture], name, { type: picture.type });
    if (matchMedia('(pointer: coarse)').matches && canShare(file)) await shareFile(file);
    else offerDownload(name, file);
  }

  protected print(): void {
    window.print();
  }

  protected fitPaper(): void {
    const { width, height } = this.bounds();
    this.#paper.textContent = `@page { size: ${Math.ceil(width)}px ${Math.ceil(height)}px; margin: 0 }`;
    document.head.append(this.#paper);
  }

  protected releasePaper(): void {
    this.#paper.remove();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const actions: Readonly<Record<string, () => void>> = {
      ArrowLeft: () => this.#panBy(keyboardPanPx, 0),
      ArrowRight: () => this.#panBy(-keyboardPanPx, 0),
      ArrowUp: () => this.#panBy(0, keyboardPanPx),
      ArrowDown: () => this.#panBy(0, -keyboardPanPx),
      '+': () => this.zoomBy(1),
      '=': () => this.zoomBy(1),
      '-': () => this.zoomBy(-1),
      '0': () => this.fit(),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  protected followFocus({ target }: FocusEvent): void {
    const viewport = this.#viewport();
    const stage = this.stage().nativeElement;
    if (!viewport || !(target instanceof Element)) return;
    if (!stage.contains(target) || !target.matches(':focus-visible')) return;
    const origin = stage.getBoundingClientRect();
    const { left, top, width, height } = target.getBoundingClientRect();
    const box = { left: left - origin.left, top: top - origin.top, width, height };
    this.#glideTo(revealBox(this.#view(), viewport, box));
  }

  #measure(): void {
    const { clientWidth: width, clientHeight: height } = this.#element;
    this.#viewport.set({ width, height });
  }

  #startDrag(): void {
    const [pointer] = this.#pointers.values();
    this.#dragStart = { pointer, view: this.#view() };
  }

  #capture(pointerId: number): void {
    this.#isDragging = true;
    this.#element.setPointerCapture(pointerId);
  }

  #gesture(): Gesture {
    const { left, top } = this.#element.getBoundingClientRect();
    return describeGesture(
      [...this.#pointers.values()].map(({ x, y }) => ({ x: x - left, y: y - top })),
    );
  }

  #reveal(target: Point, viewport: Size): void {
    this.#glideTo(revealPoint(this.#view(), viewport, target, this.revealMargin()));
  }

  #showStart(): void {
    const viewport = this.#viewport();
    if (!viewport) return;
    const shown = this.startBounds() ?? this.bounds();
    const findView = (room: Size): View =>
      startView(shown, room, this.anchor(), this.smallestStartScale(), this.limits());
    this.#moveTo(() => findView(viewport));
    this.#findRestingView = findView;
  }

  #restAgain(viewport: Size): void {
    const findView = this.#findRestingView;
    if (!findView) return;
    this.#glideTo(findView(viewport));
    this.#findRestingView = findView;
  }

  #panBy(x: number, y: number): void {
    this.#moveTo((view) => ({ ...view, x: view.x + x, y: view.y + y }));
  }

  #moveTo(change: (view: View) => View): void {
    this.#findRestingView = undefined;
    this.isGliding.set(false);
    this.#view.update(change);
  }

  #glideTo(view: View): void {
    const { x, y, scale } = this.#view();
    if (view.x === x && view.y === y && view.scale === scale) return;
    this.#findRestingView = undefined;
    this.isGliding.set(true);
    this.#view.set(view);
  }
}
