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
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MsrCenterFocusStrongIconComponent } from '@captains-chest/material-symbols-rounded-icons/center-focus-strong';
import { MsrChevronLeftIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-left';
import { MsrChevronRightIconComponent } from '@captains-chest/material-symbols-rounded-icons/chevron-right';
import { MsrCloseIconComponent } from '@captains-chest/material-symbols-rounded-icons/close';
import { MsrDownloadIconComponent } from '@captains-chest/material-symbols-rounded-icons/download';
import { MsrTuneIconComponent } from '@captains-chest/material-symbols-rounded-icons/tune';
import { firstMarks } from '../copy-highlights/constants';
import { Highlight, HighlightShape, HighlightedLine, Mark } from '../copy-highlights/types';
import { CopyPage } from '../copy-page/copy-page';
import { Editor } from '../editor/editor';
import { Reference, SourceCopy } from '../family-tree/models';
import { HighlightDetails } from '../highlight-details/highlight-details';
import { HighlightTools } from '../highlight-tools/highlight-tools';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { TranslationKey } from '../language/types';
import { PageTurner } from '../page-turner/page-turner';
import { Bounds, Point } from '../pan-zoom/models';
import { PanZoom } from '../pan-zoom/pan-zoom';
import { openPdf } from '../pdf/functions';
import { baseNameOf, canBeViewed, isPicture } from '../photos/functions';
import { Photos } from '../photos/photos';
import { highlightCopy } from '../source-copies/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { pageLimits, pageWidth, revealMarginPx } from './constants';
import { findMiddle, findStartBounds, highlightsOn, openPdfPage, openPicture } from './functions';
import { NumberedHighlight } from './models';

@Component({
  selector: 'dialog[app-copy-viewer]',
  imports: [
    CopyPage,
    HighlightDetails,
    HighlightTools,
    MsrCenterFocusStrongIconComponent,
    MsrChevronLeftIconComponent,
    MsrChevronRightIconComponent,
    MsrCloseIconComponent,
    MsrDownloadIconComponent,
    MsrTuneIconComponent,
    PageTurner,
    PanZoom,
    Translate,
  ],
  templateUrl: './copy-viewer.html',
  styleUrl: './copy-viewer.scss',
  host: {
    tabindex: '-1',
    '[attr.aria-label]': 'name()',
    '(close)': 'openFile.set(undefined)',
    '(cancel)': 'stopDrawingFirst($event)',
    '(keydown.pageUp)': 'turnBy(-1, $event)',
    '(keydown.pageDown)': 'turnBy(1, $event)',
  },
})
export class CopyViewer {
  readonly reference = input.required<Reference>();
  readonly openFile = model<string>();

  protected readonly editor = inject(Editor);
  readonly #document = inject(TreeDocument);
  readonly #photos = inject(Photos);

  protected readonly limits = pageLimits;
  protected readonly revealMargin = revealMarginPx;
  protected readonly copies = computed(() =>
    this.reference().copies.filter(
      (copy) => canBeViewed(copy) && this.#photos.stored().has(copy.file),
    ),
  );
  protected readonly position = computed(() =>
    this.copies().findIndex(({ file }) => file === this.openFile()),
  );
  protected readonly copy = computed<SourceCopy | undefined>(() => this.copies()[this.position()]);
  protected readonly fileName = computed(() => baseNameOf(this.copy()?.file ?? ''));
  protected readonly name = computed(() => this.copy()?.title || this.reference().title);
  readonly #highlights = computed(() => this.copy()?.highlights ?? []);
  // Only the names, so the file is not opened again every time a highlight changes the tree.
  readonly #openPicture = computed(() => this.#fileWhen(true));
  readonly #openDocument = computed(() => this.#fileWhen(false));

  protected readonly tool = linkedSignal<string | undefined, HighlightShape | undefined>({
    source: this.openFile,
    computation: () => undefined,
  });
  protected readonly isDetailed = linkedSignal<string | undefined, boolean>({
    source: this.openFile,
    computation: () => false,
  });
  // Only to see what is under the highlights, so it is never saved.
  protected readonly transparency = linkedSignal<string | undefined, number>({
    source: this.openFile,
    computation: () => 0,
  });
  protected readonly shownHighlight = linkedSignal<string | undefined, number | undefined>({
    source: this.openFile,
    computation: () => (untracked(this.#highlights).length > 0 ? 0 : undefined),
  });
  readonly #wantedPage = linkedSignal<string | undefined, number>({
    source: this.openFile,
    computation: () => untracked(this.#highlights).at(0)?.page ?? 1,
  });
  // Counts up, so the same highlight can be shown again after someone has moved away from it.
  readonly #timesShown = signal(0);

  protected readonly address = resource({
    params: () => this.#openPicture() ?? this.#openDocument(),
    loader: ({ params: file }) => this.#photos.addressOf({ file }),
  });
  readonly #pdf = resource({
    params: () => this.#openDocument(),
    loader: async ({ params: file, abortSignal }) => {
      const content = await this.#photos.read(file);
      if (!content) throw new Error(`${file} is not here`);
      const pdf = await openPdf(content);
      if (abortSignal.aborted) pdf.close();
      return pdf;
    },
  });
  protected readonly page = resource({
    params: () => {
      const address = this.#openPicture() && this.address.hasValue() && this.address.value();
      if (address) return { address, pdf: undefined };
      const pdf = this.#pdf.hasValue() ? this.#pdf.value() : undefined;
      return pdf && { pdf, number: this.pageNumber() };
    },
    loader: ({ params }) =>
      params.pdf ? openPdfPage(params.pdf, params.number) : openPicture(params.address),
  });
  protected readonly isUndrawable = linkedSignal<unknown, boolean>({
    source: () => this.page.hasValue() && this.page.value(),
    computation: () => false,
  });
  protected readonly hasProblem = computed(
    () =>
      this.isUndrawable() ||
      [this.address, this.#pdf, this.page].some((file) => file.status() === 'error'),
  );
  protected readonly pageCount = computed(() =>
    this.#pdf.hasValue() ? this.#pdf.value().pageCount : 1,
  );
  // A highlight can be on a page that the file does not have, when another file took its place.
  protected readonly pageNumber = computed(() => Math.min(this.#wantedPage(), this.pageCount()));
  protected readonly selected = linkedSignal<unknown, number | undefined>({
    source: () => [this.openFile(), this.pageNumber()].join(),
    computation: () => undefined,
  });

  protected readonly selectedHighlight = computed<Highlight | undefined>(
    () => this.#highlights()[this.selected() ?? -1],
  );
  // What a line is like while its height or thickness is being changed. It is saved when that is done.
  readonly #adjusted = linkedSignal<unknown, NumberedHighlight | undefined>({
    source: () => [this.#highlights(), this.selected()],
    computation: () => undefined,
  });
  protected readonly isWritingMissing = linkedSignal<unknown, boolean>({
    source: () => [this.#highlights(), this.selected()],
    computation: () => false,
  });
  protected readonly highlightsHere = computed(() => {
    const adjusted = this.#adjusted();
    return highlightsOn(this.#highlights(), this.pageNumber()).map((numbered) =>
      numbered.index === adjusted?.index ? adjusted : numbered,
    );
  });
  // The details take some of the room, and should not cover what they are about.
  protected readonly middleOfSelected = computed<Point | undefined>(() => {
    const highlight = this.selectedHighlight();
    return highlight && findMiddle(highlight, this.bounds());
  });
  protected readonly selectedKey = computed(() =>
    this.isDetailed() && this.selected() !== undefined ? String(this.selected()) : undefined,
  );
  protected readonly bounds = computed<Bounds>(() => {
    const { width, height } = (this.page.hasValue() && this.page.value()) || {
      width: pageWidth,
      height: pageWidth,
    };
    return { left: 0, top: 0, width, height };
  });
  protected readonly startBounds = computed(() => {
    const highlight = this.#highlights()[this.shownHighlight() ?? -1];
    return highlight?.page === this.pageNumber()
      ? findStartBounds(highlight, this.bounds())
      : undefined;
  });
  protected readonly viewKey = computed(() =>
    [this.openFile(), this.pageNumber(), this.#timesShown()].join('/'),
  );
  protected readonly panZoom = viewChild(PanZoom);
  protected readonly copyPage = viewChild(CopyPage);
  protected readonly scale = computed(() => this.panZoom()?.scale() ?? 1);

  readonly #element = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;

  constructor() {
    const dialog = this.#element;
    afterRenderEffect(() => {
      if (this.position() < 0) dialog.close();
      else if (!dialog.open) dialog.showModal();
    });
    effect((onCleanup) => {
      const pdf = this.#pdf.hasValue() ? this.#pdf.value() : undefined;
      onCleanup(() => pdf?.close());
    });
  }

  protected step(by: number): void {
    const next = this.copies()[this.position() + by];
    if (next) this.openFile.set(next.file);
  }

  protected turnTo(page: number): void {
    this.shownHighlight.set(undefined);
    this.#wantedPage.set(page);
  }

  protected turnBy(by: number, event: Event): void {
    if ((event.target as HTMLElement).matches('[type=range]')) return;
    event.preventDefault();
    const page = this.pageNumber() + by;
    if (page < 1 || page > this.pageCount()) return;
    // A highlight goes away with its page, and the keys should still work.
    if ((event.target as HTMLElement).closest('[app-copy-highlight], app-copy-line'))
      this.#element.focus();
    this.turnTo(page);
  }

  protected showNextHighlight(): void {
    const highlights = this.#highlights();
    const next = ((this.shownHighlight() ?? -1) + 1) % highlights.length;
    this.#wantedPage.set(highlights[next].page);
    this.shownHighlight.set(next);
    this.#timesShown.update((times) => times + 1);
    this.#showInvisible();
  }

  protected chooseTool(tool: HighlightShape | undefined): void {
    this.tool.set(tool);
    if (tool) this.isDetailed.set(true);
  }

  protected select(index: number | undefined): void {
    this.selected.set(index);
    if (index !== undefined) this.isDetailed.set(true);
  }

  protected stopDrawingFirst(event: Event): void {
    if (!this.tool()) return;
    event.preventDefault();
    this.tool.set(undefined);
  }

  protected add(mark: Mark): void {
    const highlights = this.#highlights();
    this.tool.set(undefined);
    this.#save('copyViewer.highlighted', [...highlights, { ...mark, page: this.pageNumber() }]);
    this.select(highlights.length);
    this.#showInvisible();
  }

  protected place(shape: HighlightShape): void {
    this.add(firstMarks[shape]);
  }

  protected move({ index, highlight }: NumberedHighlight): void {
    this.#save('copyViewer.movedHighlight', this.#highlights().with(index, highlight));
  }

  protected adjust(highlight: HighlightedLine): void {
    const index = this.selected();
    if (index !== undefined) this.#adjusted.set({ index, highlight });
  }

  protected settle(): void {
    const adjusted = this.#adjusted();
    if (adjusted) this.move(adjusted);
  }

  protected findWriting(line: HighlightedLine): void {
    const [index, highlight] = [this.selected(), this.copyPage()?.fitAgain(line)];
    this.isWritingMissing.set(!highlight);
    if (index !== undefined && highlight) this.move({ index, highlight });
  }

  protected removeAt(index: number | undefined): void {
    this.selected.set(undefined);
    // What had the focus goes away, and the keys should still work.
    this.#element.focus();
    this.#save(
      'copyViewer.removedHighlight',
      this.#highlights().filter((_, position) => position !== index),
    );
  }

  // What someone draws or asks to see has to be there, also after the others were made invisible.
  #showInvisible(): void {
    this.transparency.update((percent) => (percent === 100 ? 0 : percent));
  }

  #save(description: TranslationKey, highlights: readonly Highlight[]): void {
    const [reference, file] = [this.reference(), this.copy()?.file];
    if (!file) return;
    this.#document.edit(translate(description, { name: this.name() }), (records) =>
      highlightCopy(records, reference, file, highlights),
    );
  }

  #fileWhen(isWanted: boolean): string | undefined {
    const copy = this.copy();
    return copy && isPicture(copy) === isWanted ? copy.file : undefined;
  }
}
