import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrCenterFocusStrongIconComponent } from '@captains-chest/material-symbols-rounded-icons/center-focus-strong';
import { MsrCloseIconComponent } from '@captains-chest/material-symbols-rounded-icons/close';
import { MsrEditIconComponent } from '@captains-chest/material-symbols-rounded-icons/edit';
import { MsrPersonIconComponent } from '@captains-chest/material-symbols-rounded-icons/person';
import { AddRelatives } from '../add-relatives/add-relatives';
import { Editor } from '../editor/editor';
import { EvidenceMark } from '../evidence-mark/evidence-mark';
import { LifeEvent, Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { Photo } from '../photo/photo';
import { Photos } from '../photos/photos';
import { Relatives } from '../relatives/relatives';
import { TreeStore } from '../tree-store/tree-store';

const isDefined = (event: LifeEvent | undefined): event is LifeEvent => event !== undefined;

@Component({
  selector: 'aside[app-person-summary]',
  imports: [
    AddRelatives,
    EvidenceMark,
    MsrCenterFocusStrongIconComponent,
    MsrCloseIconComponent,
    MsrEditIconComponent,
    MsrPersonIconComponent,
    Photo,
    Relatives,
    RouterLink,
    Translate,
  ],
  templateUrl: './person-summary.html',
  styleUrl: './person-summary.scss',
  host: { '[attr.aria-label]': 'label()' },
})
export class PersonSummary {
  readonly person = input.required<Person>();

  protected readonly label = computed(() => translate('personSummary.selectedPerson'));
  readonly #photos = inject(Photos);
  protected readonly store = inject(TreeStore);
  protected readonly editor = inject(Editor);
  protected readonly portrait = computed(() => this.#photos.portraitOf(this.person()));
  protected readonly relation = computed(() => this.store.relationOf()(this.person()));
  protected readonly profileLink = computed(() => this.store.linkTo('person', this.person()));
  protected readonly centreLink = computed(() =>
    this.store.linkTo(this.store.chartView(), this.person()),
  );
  protected readonly facts = computed(() => {
    const { birth, death, occupation } = this.person();
    return [
      ...[birth, death].filter(isDefined).map(({ label, date, place }) => ({
        label,
        value: [date?.text, place].filter(Boolean).join(', ') || translate('common.dateNotKnown'),
      })),
      ...(occupation ? [{ label: translate('common.occupation'), value: occupation }] : []),
    ];
  });
}
