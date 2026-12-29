import { Component, computed, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { buildFamilyTree } from '../family-tree/functions';
import { drawFan } from '../fan-layout/functions';
import { FanSegment } from '../fan-segment/fan-segment';
import { parseRecords } from '../gedcom/functions';
import { currentLanguage } from '../language/functions';
import { Translate } from '../language/translate';
import { suggestStartPeople } from '../start-person/functions';
import { readStartPersonId } from '../tree-editing/functions';
import { exampleNames } from '../tree-import/constants';

const previewGenerations = 4;

@Component({
  selector: 'app-fan-preview',
  imports: [FanSegment, RouterLink, Translate],
  templateUrl: './fan-preview.html',
  styleUrl: './fan-preview.scss',
})
export class FanPreview {
  readonly #example = resource({
    loader: async () => (await fetch(`examples/${exampleNames[currentLanguage()]}`)).text(),
  });

  protected readonly fan = computed(() => {
    if (!this.#example.hasValue()) return undefined;
    const records = parseRecords(this.#example.value());
    const tree = buildFamilyTree(records);
    const person =
      tree.people.get(readStartPersonId(records) ?? '') ?? suggestStartPeople(tree)[0]?.person;
    if (!person) return undefined;
    const { segments, bounds } = drawFan(tree, person, previewGenerations);
    return {
      segments,
      person,
      viewBox: `${bounds.left} ${bounds.top} ${bounds.width} ${bounds.height}`,
    };
  });
}
