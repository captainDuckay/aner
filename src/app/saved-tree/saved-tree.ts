import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrDeleteIconComponent } from '@captains-chest/material-symbols-rounded-icons/delete';
import { currentLocale, translate } from '../language/functions';
import { Translate } from '../language/translate';
import { Phrase } from '../phrase/phrase';
import { hasUnkeptChanges, hasUnkeptPhotos } from '../tree-archive/functions';
import { SavedTree as SavedTreeModel } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';

@Component({
  selector: 'li[app-saved-tree]',
  imports: [MsrDeleteIconComponent, Phrase, RouterLink, Translate],
  templateUrl: './saved-tree.html',
  styleUrl: './saved-tree.scss',
})
export class SavedTree {
  readonly tree = input.required<SavedTreeModel>();

  protected readonly isAsking = signal(false);
  protected readonly people = computed(() =>
    translate('counts.people', { count: this.tree().peopleCount }),
  );
  protected readonly changedOn = computed(() =>
    new Date(this.tree().changedAt).toLocaleDateString(currentLocale(), { dateStyle: 'medium' }),
  );
  protected readonly isOnlyHere = computed(
    () => hasUnkeptChanges(this.tree()) || hasUnkeptPhotos(this.tree()),
  );

  readonly #archive = inject(TreeArchive);

  protected remove(): void {
    void this.#archive.remove(this.tree().id);
  }
}
