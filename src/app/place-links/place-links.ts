import { NgComponentOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { MsrOpenInNewIconComponent } from '@captains-chest/material-symbols-rounded-icons/open-in-new';
import { Translate } from '../language/translate';
import { listPlaceLinks } from './functions';
import { linkIcons } from './icons';
import { SoughtPlace } from './models';

@Component({
  selector: 'ul[app-place-links]',
  imports: [MsrOpenInNewIconComponent, NgComponentOutlet, Translate],
  templateUrl: './place-links.html',
  styleUrl: './place-links.scss',
})
export class PlaceLinks {
  readonly place = input.required<SoughtPlace>();

  protected readonly links = computed(() =>
    listPlaceLinks(this.place()).map((link) => ({ ...link, icon: linkIcons[link.kind] })),
  );
}
