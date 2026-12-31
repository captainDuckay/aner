import { Component, computed, input } from '@angular/core';
import { MsrOpenInNewIconComponent } from '@captains-chest/material-symbols-rounded-icons/open-in-new';
import { KeepCopy } from '../keep-copy/keep-copy';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { describeUrl } from '../rich-text/functions';
import { Reference } from '../source-copies/models';

@Component({
  selector: 'li[app-unkept-page]',
  imports: [KeepCopy, MsrOpenInNewIconComponent, Translate],
  templateUrl: './unkept-page.html',
  styleUrl: './unkept-page.scss',
})
export class UnkeptPage {
  readonly reference = input.required<Reference>();

  protected readonly site = computed(() => describeUrl(this.reference().url));
  protected readonly page = computed(() => {
    const { citation, url } = this.reference();
    return citation.page.replace(url, '').replace(/[\s,;:]+$/, '');
  });
  protected readonly people = computed(() => {
    const [first, ...others] = this.reference().people;
    if (!first || others.length === 0) return first?.name ?? '';
    return translate('counts.withOthers', { person: first.name, count: others.length });
  });
}
