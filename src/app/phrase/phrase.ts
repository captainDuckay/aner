import { Component, computed, input } from '@angular/core';
import { translate } from '../language/functions';
import { TextValues } from '../language/models';
import { TranslationKey } from '../language/types';
import { splitPhrase } from './functions';

@Component({
  selector: '[app-phrase]',
  templateUrl: './phrase.html',
  styleUrl: './phrase.scss',
})
export class Phrase {
  readonly key = input.required<TranslationKey>({ alias: 'app-phrase' });
  readonly links = input<Readonly<Record<string, string>>>({});
  readonly values = input<TextValues>();

  protected readonly parts = computed(() => splitPhrase(translate(this.key(), this.values())));
}
