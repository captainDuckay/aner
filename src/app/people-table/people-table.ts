import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MsrArrowDownwardIconComponent } from '@captains-chest/material-symbols-rounded-icons/arrow-downward';
import { MsrArrowUpwardIconComponent } from '@captains-chest/material-symbols-rounded-icons/arrow-upward';
import { evidenceLabels, evidenceLevels } from '../family-tree/constants';
import { ancestorsOf } from '../kinship/functions';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PeopleRow } from '../people-row/people-row';
import { TreeStore } from '../tree-store/tree-store';
import { peopleColumns } from './constants';
import { buildRows, filterRows, sortRows, splitIntoParts } from './functions';
import { PeopleFilter, Sorting } from './models';
import { SortColumn } from './types';

const rowsPerPart = 100;
const typicalRowHeightPx = 40;

@Component({
  selector: 'app-people-table',
  imports: [
    FormField,
    MsrArrowDownwardIconComponent,
    MsrArrowUpwardIconComponent,
    PeopleRow,
    Translate,
  ],
  templateUrl: './people-table.html',
  styleUrl: './people-table.scss',
})
export class PeopleTable {
  protected readonly store = inject(TreeStore);
  protected readonly columns = peopleColumns;
  protected readonly evidenceOptions = evidenceLevels.map((level) => ({
    level,
    label: evidenceLabels[level],
  }));

  protected readonly filter = form(
    signal<PeopleFilter>({ text: '', evidence: '', onlyAncestors: false }),
  );
  protected readonly sorting = signal<Sorting>({ column: 'relation', isDescending: false });

  readonly #rows = computed(() => {
    const [tree, start] = [this.store.tree(), this.store.startPerson()];
    return tree && start ? buildRows(tree, start, this.store.relationOf()) : [];
  });
  readonly #ancestorIds = computed(() => {
    const [tree, start] = [this.store.tree(), this.store.startPerson()];
    return new Set(tree && start ? ancestorsOf(tree, start).map(({ person }) => person.id) : []);
  });
  protected readonly rows = computed(() =>
    sortRows(filterRows(this.#rows(), this.filter().value(), this.#ancestorIds()), this.sorting()),
  );
  protected readonly parts = computed(() =>
    splitIntoParts(this.rows(), rowsPerPart).map((rows) => ({
      rows,
      height: rows.length * typicalRowHeightPx,
    })),
  );
  protected readonly count = computed(() => {
    const [shown, total] = [this.rows().length, this.#rows().length];
    return shown === total
      ? translate('counts.people', { count: total })
      : translate('peopleTable.of', {
          shown,
          people: translate('counts.people', { count: total }),
        });
  });

  protected sortBy(column: SortColumn): void {
    this.sorting.update((current) => ({
      column,
      isDescending: current.column === column && !current.isDescending,
    }));
  }

  protected sortState(column: SortColumn): 'ascending' | 'descending' | null {
    const { column: current, isDescending } = this.sorting();
    if (current !== column) return null;
    return isDescending ? 'descending' : 'ascending';
  }
}
