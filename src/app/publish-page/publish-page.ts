import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  linkedSignal,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { FormField, debounce, disabled, form } from '@angular/forms/signals';
import { MsrDownloadIconComponent } from '@captains-chest/material-symbols-rounded-icons/download';
import { MsrOpenInNewIconComponent } from '@captains-chest/material-symbols-rounded-icons/open-in-new';
import { mostFilesToDrop } from '../finished-site/constants';
import { readAddress } from '../finished-site/functions';
import { peopleWithIds } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { Notices } from '../notices/notices';
import { isPicture } from '../photos/functions';
import { Photos } from '../photos/photos';
import { PrivatePeople } from '../private-people/private-people';
import { PublishingForm } from '../published-site/models';
import { isReleased, prepareForPublic, setReleased } from '../publishing/functions';
import { PublicTree, PublishingChoices } from '../publishing/models';
import { ReleaseDialog } from '../release-dialog/release-dialog';
import { viewerFolder } from '../site-package/constants';
import { SitePackage } from '../site-package/site-package';
import { listCopies } from '../source-copies/functions';
import { TreeDocument } from '../tree-document/tree-document';
import { TreeStore } from '../tree-store/tree-store';

const typingPauseMs = 400;
const textsPerPage = 8;

@Component({
  selector: 'app-publish-page',
  imports: [
    FormField,
    MsrDownloadIconComponent,
    MsrOpenInNewIconComponent,
    PrivatePeople,
    ReleaseDialog,
    Translate,
  ],
  providers: [SitePackage],
  templateUrl: './publish-page.html',
  styleUrl: './publish-page.scss',
})
export class PublishPage {
  readonly #document = inject(TreeDocument);
  readonly #notices = inject(Notices);
  readonly #photos = inject(Photos);
  readonly #store = inject(TreeStore);
  protected readonly package = inject(SitePackage);

  protected readonly viewerFolder = viewerFolder;
  protected readonly toRelease = signal<Person | undefined>(undefined);
  protected readonly choices = form(
    linkedSignal({
      source: () => this.#document.entry()?.id,
      computation: (): PublishingForm => ({
        title: this.#document.entry()?.title ?? '',
        includesNotes: true,
        includesPhotos: true,
        includesAdditions: true,
        includesCopies: false,
        allowsSearch: false,
        host: 'docker',
        address: '',
      }),
    }),
    (path) => {
      debounce(path.title, typingPauseMs);
      disabled(path.includesCopies, ({ valueOf }) => !valueOf(path.includesPhotos));
      disabled(path.address, ({ valueOf }) => valueOf(path.host) === 'docker');
    },
  );

  readonly #pictures = computed(
    () => new Set([...this.#photos.stored()].filter((file) => isPicture({ file, format: '' }))),
  );
  protected readonly hasPhotos = computed(() => this.#pictures().size > 0);
  protected readonly hasCopies = computed(() => {
    const tree = this.#document.tree();
    return !!tree && listCopies(tree).some(({ file }) => this.#pictures().has(file));
  });
  // What the page tells does not depend on the choices, so nothing moves when one is changed. A text
  // that names somebody private is left out whether or not the other notes are.
  protected readonly overview = computed(() =>
    this.#prepare({
      includesNotes: true,
      includesAdditions: true,
      includesCopies: true,
      photoFiles: this.#pictures(),
    }),
  );
  readonly #result = computed(() => {
    const includesNotes = this.choices.includesNotes().value();
    const includesPhotos = this.choices.includesPhotos().value();
    const includesAdditions = this.choices.includesAdditions().value();
    const includesCopies = this.choices.includesCopies().value() || !this.hasCopies();
    return includesNotes && includesPhotos && includesAdditions && includesCopies
      ? this.overview()
      : this.#prepare({
          includesNotes,
          includesAdditions,
          includesCopies,
          photoFiles: includesPhotos ? this.#pictures() : new Set(),
        });
  });

  protected readonly released = computed(() => {
    const tree = this.#document.tree();
    const ids = this.#document
      .records()
      .filter(isReleased)
      .map(({ id }) => id);
    return tree ? peopleWithIds(tree, ids) : [];
  });
  protected readonly summary = computed(() => {
    const { publicCount = 0, privatePeople = [] } = this.overview() ?? {};
    return translate('publishPage.summary', {
      shown: translate('counts.peopleShown', { count: publicCount }),
      private: translate('counts.peoplePrivate', { count: privatePeople.length }),
    });
  });
  readonly #textLimit = signal(textsPerPage);
  protected readonly texts = computed(() =>
    (this.overview()?.withheldTexts ?? []).slice(0, this.#textLimit()),
  );
  protected readonly hiddenTexts = computed(
    () => (this.overview()?.withheldTexts.length ?? 0) - this.texts().length,
  );
  protected readonly photosLeftOut = computed(() => {
    const count = this.#pictures().size - (this.overview()?.photoFiles.length ?? 0);
    return count > 0 ? translate('counts.photosLeftOut', { count }) : '';
  });
  protected readonly filesLeftOut = computed(() => {
    const count = this.#photos.stored().size - this.#pictures().size;
    return count > 0 ? translate('counts.filesLeftOut', { count }) : '';
  });

  readonly #title = computed(
    () => this.choices.title().value().trim() || translate('common.familyTree'),
  );
  readonly #hasRecalledChoices = signal(false);
  protected readonly site = resource({
    params: () => {
      if (!this.#hasRecalledChoices()) return undefined;
      const tree = this.#result();
      const choices = { title: this.#title(), allowsSearch: this.choices.allowsSearch().value() };
      return tree && tree.publicCount > 0 ? { tree, choices } : undefined;
    },
    loader: async ({ params: { tree, choices }, abortSignal }) => {
      const prepared = await this.package.prepare(tree, choices, abortSignal);
      await this.package.preview(prepared, {
        page: location.hash,
        form: untracked(this.choices().value),
      });
      return prepared;
    },
  });
  protected readonly isReady = computed(() => this.site.hasValue() && !this.site.isLoading());
  protected readonly preparing = computed(() => {
    const count = this.package.photosLeft();
    return count > 0
      ? translate('counts.photosBeingPrepared', { count })
      : translate('publishPage.preparing');
  });
  protected readonly isApproved = linkedSignal({
    source: () => (this.isReady() ? this.site.value() : undefined),
    computation: () => false,
  });
  protected readonly isPacking = signal(false);
  protected readonly isForDocker = computed(() => this.choices.host().value() === 'docker');
  readonly #address = computed(() => readAddress(this.choices.address().value()));
  protected readonly hasWrongAddress = computed(
    () => !this.isForDocker() && this.#address() === undefined,
  );

  constructor() {
    void this.#recallChoices();
    effect(() => {
      const form = this.choices().value();
      if (this.isReady()) void this.package.rememberChoices({ page: location.hash, form });
    });
    inject(DestroyRef).onDestroy(() => void this.package.forgetPreview());
  }

  #prepare(choices: Omit<PublishingChoices, 'now' | 'startId'>): PublicTree | undefined {
    const tree = this.#document.tree();
    return (
      tree &&
      prepareForPublic(this.#document.records(), tree, {
        now: new Date(),
        startId: this.#store.startPerson()?.id,
        ...choices,
      })
    );
  }

  // The preview may have been opened in this same tab, and then the page starts over afterwards.
  async #recallChoices(): Promise<void> {
    const preview = await this.package.readPreview().catch(() => undefined);
    if (preview?.page === location.hash) {
      this.choices().value.update((form) => ({ ...form, ...preview.form }));
    }
    this.#hasRecalledChoices.set(true);
  }

  protected showMoreTexts(): void {
    this.#textLimit.update((limit) => limit + textsPerPage);
  }

  protected setReleased(person: Person, isPublic: boolean): void {
    this.#document.edit(
      translate(isPublic ? 'publishPage.isShown' : 'publishPage.isPrivateAgain', {
        person: person.name,
      }),
      (records) => setReleased(records, person.id, isPublic),
    );
  }

  protected async download(): Promise<void> {
    if (!this.isReady() || !this.isApproved() || !this.site.hasValue()) return;
    if (this.hasWrongAddress()) return;
    this.isPacking.set(true);
    try {
      if (this.isForDocker()) {
        await this.package.downloadForDocker(this.site.value());
        this.#notices.show(translate('publishPage.downloaded'));
      } else {
        const site = this.site.value();
        const count = await this.package.downloadWebsite(site, this.#address() || undefined);
        const isLarge = count > mostFilesToDrop;
        this.#notices.show(
          translate(isLarge ? 'publishPage.downloadedLarge' : 'publishPage.downloadedWebsite'),
        );
      }
    } catch {
      this.#notices.show(translate('publishPage.couldNotBePacked'));
    } finally {
      this.isPacking.set(false);
    }
  }
}
