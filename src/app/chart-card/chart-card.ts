import { Component, computed, input, output } from '@angular/core';
import { MsrAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/add';
import { MsrPersonAddIconComponent } from '@captains-chest/material-symbols-rounded-icons/person-add';
import { MsrRemoveIconComponent } from '@captains-chest/material-symbols-rounded-icons/remove';
import { MsrSyncAltIconComponent } from '@captains-chest/material-symbols-rounded-icons/sync-alt';
import { Person } from '../family-tree/models';
import { joinInWords, translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PersonCard } from '../person-card/person-card';
import {
  CardSize,
  CardToggle,
  ChartCard as ChartCardModel,
  MissingParent,
  OtherParents,
} from '../tree-layout/models';

const describeToggle = ({ isOpen, addsParents, hiddenCount }: CardToggle): string => {
  if (addsParents)
    return isOpen ? translate('chartCard.hideEmptyPlaces') : translate('chartCard.addParents');
  return isOpen
    ? translate('chartCard.hideThisBranch')
    : translate('chartCard.showMore', { hiddenCount });
};

@Component({
  selector: 'app-chart-card',
  imports: [
    MsrAddIconComponent,
    MsrPersonAddIconComponent,
    MsrRemoveIconComponent,
    MsrSyncAltIconComponent,
    PersonCard,
    Translate,
  ],
  templateUrl: './chart-card.html',
  styleUrl: './chart-card.scss',
  host: {
    '[style.translate]': 'position()',
    '[style.width.px]': 'size().width',
    '[style.height.px]': 'size().height',
    '[attr.data-line]': 'card().line',
  },
})
export class ChartCard {
  readonly card = input.required<ChartCardModel>();
  readonly size = input.required<CardSize>();
  readonly isSelected = input(false);
  readonly choose = output<Person>();
  readonly centre = output<Person>();
  readonly toggle = output<string>();
  readonly fill = output<MissingParent>();
  readonly swapParents = output<OtherParents>();

  protected readonly position = computed(() => `${this.card().x}px ${this.card().y}px`);
  protected readonly toggles = computed(() =>
    this.card().toggles.map((toggle) => ({ ...toggle, label: describeToggle(toggle) })),
  );
  protected readonly swapLabel = computed(() =>
    translate('chartCard.showOtherParents', {
      parents: joinInWords((this.card().otherParents?.people ?? []).map(({ name }) => name)),
    }),
  );
}
