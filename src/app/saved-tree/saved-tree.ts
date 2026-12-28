import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrDeleteIconComponent } from '@captains-chest/material-symbols-rounded-icons/delete';
import { countOf } from '../text/functions';
import { hasUnkeptChanges, hasUnkeptPhotos } from '../tree-archive/functions';
import { SavedTree as SavedTreeModel } from '../tree-archive/models';
import { TreeArchive } from '../tree-archive/tree-archive';

const dayFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });

@Component({
  selector: 'li[app-saved-tree]',
  imports: [MsrDeleteIconComponent, RouterLink],
  templateUrl: './saved-tree.html',
  styleUrl: './saved-tree.scss',
})
export class SavedTree {
  readonly tree = input.required<SavedTreeModel>();

  protected readonly isAsking = signal(false);
  protected readonly people = computed(() => countOf(this.tree().peopleCount, 'person', 'people'));
  protected readonly changedOn = computed(() => dayFormat.format(this.tree().changedAt));
  protected readonly isOnlyHere = computed(
    () => hasUnkeptChanges(this.tree()) || hasUnkeptPhotos(this.tree()),
  );

  readonly #archive = inject(TreeArchive);

  protected remove(): void {
    void this.#archive.remove(this.tree().id);
  }
}
