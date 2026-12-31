import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MsrHomeIconComponent } from '@captains-chest/material-symbols-rounded-icons/home';
import { ChartSwitch } from '../chart-switch/chart-switch';
import { Translate } from '../language/translate';
import { TreeStore } from '../tree-store/tree-store';

@Component({
  selector: 'app-chart-toolbar',
  imports: [ChartSwitch, MsrHomeIconComponent, RouterLink, Translate],
  templateUrl: './chart-toolbar.html',
  styleUrl: './chart-toolbar.scss',
})
export class ChartToolbar {
  readonly view = input.required<string>();
  readonly hasSwitch = input(true);

  protected readonly store = inject(TreeStore);
  protected readonly startLink = computed(() => this.store.linkTo(this.view()));
  protected readonly isAtStart = computed(
    () => this.store.centre()?.id === this.store.startPerson()?.id,
  );
}
