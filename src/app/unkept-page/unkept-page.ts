import { Component, computed, input } from '@angular/core';
import { MsrOpenInNewIconComponent } from '@captains-chest/material-symbols-rounded-icons/open-in-new';
import { KeepCopy } from '../keep-copy/keep-copy';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { describeUrl } from '../rich-text/functions';
import { UnkeptReference } from '../source-copies/models';

@Component({
  selector: 'li[app-unkept-page]',
  imports: [KeepCopy, MsrOpenInNewIconComponent, Translate],
  templateUrl: './unkept-page.html',
  styleUrl: './unkept-page.scss',
})
export class UnkeptPage {
  readonly unkept = input.required<UnkeptReference>();

  protected readonly site = computed(() => describeUrl(this.unkept().url));
  protected readonly page = computed(() => {
    const { reference, url } = this.unkept();
    return reference.page.replace(url, '').replace(/[\s,;:]+$/, '');
  });
  protected readonly people = computed(() => {
    const [first, ...others] = this.unkept().people;
    if (!first || others.length === 0) return first?.name ?? '';
    return translate('counts.withOthers', { person: first.name, count: others.length });
  });
}
