import { Component, computed, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { buildFamilyTree } from '../family-tree/functions';
import { FanDrawing } from '../fan-drawing/fan-drawing';
import { parseRecords } from '../gedcom/functions';
import { currentLanguage } from '../language/functions';
import { Translate } from '../language/translate';
import { suggestStartPeople } from '../start-person/functions';
import { readStartPersonId } from '../tree-editing/functions';
import { exampleNames } from '../tree-import/constants';

@Component({
  selector: 'app-fan-preview',
  imports: [FanDrawing, RouterLink, Translate],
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
    return person && { tree, person };
  });
}
