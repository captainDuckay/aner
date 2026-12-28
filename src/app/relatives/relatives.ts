import { Component, computed, inject, input } from '@angular/core';
import { parentsOf, partnershipsOf, siblingsOf } from '../family-tree/functions';
import { Partnership, Person } from '../family-tree/models';
import { MsrLinkOffIconComponent } from '@captains-chest/material-symbols-rounded-icons/link-off';
import { PersonLink } from '../person-link/person-link';
import { TreeDocument } from '../tree-document/tree-document';
import { unlinkRelative } from '../tree-editing/functions';
import { TreeStore } from '../tree-store/tree-store';

interface Relative {
  readonly person: Person;
  readonly role: string;
  readonly familyId: string | undefined;
  readonly leaverId: string;
}

interface RelativeGroup {
  readonly key: string;
  readonly title: string;
  readonly people: readonly Relative[];
}

const describeMarriage = ({ family }: Partnership): string => {
  const marriage = family.events.find(({ tag }) => tag === 'MARR');
  return marriage?.date ? `Married ${marriage.date.text}` : '';
};

@Component({
  selector: 'app-relatives',
  imports: [MsrLinkOffIconComponent, PersonLink],
  templateUrl: './relatives.html',
  styleUrl: './relatives.scss',
})
export class Relatives {
  readonly person = input.required<Person>();
  readonly opensProfile = input(false);
  readonly canDisconnect = input(false);

  readonly #document = inject(TreeDocument);
  readonly #store = inject(TreeStore);

  protected readonly groups = computed<readonly RelativeGroup[]>(() => {
    const [tree, person] = [this.#store.tree(), this.person()];
    if (!tree) return [];
    const { father, mother } = parentsOf(tree, person);
    const partnerships = partnershipsOf(tree, person);
    const parentFamilyId = person.parentFamilyIds[0];
    const parent = (relative: Person) => ({
      person: relative,
      role: { male: 'Father', female: 'Mother', unknown: 'Parent' }[relative.sex],
      familyId: parentFamilyId,
      leaverId: relative.id,
    });
    const child =
      (familyId: string | undefined) =>
      (relative: Person): Relative => ({
        person: relative,
        role: '',
        familyId,
        leaverId: relative.id,
      });
    return [
      {
        key: 'parents',
        title: 'Parents',
        people: [father, mother].flatMap((relative) => (relative ? [parent(relative)] : [])),
      },
      ...partnerships.flatMap((partnership) => [
        {
          key: `${partnership.family.id}-partner`,
          title: 'Partner',
          people: partnership.partner
            ? [
                {
                  person: partnership.partner,
                  role: describeMarriage(partnership),
                  familyId: partnership.family.id,
                  leaverId: person.id,
                },
              ]
            : [],
        },
        {
          key: `${partnership.family.id}-children`,
          title:
            partnerships.length > 1 && partnership.partner
              ? `Children with ${partnership.partner.givenName}`
              : 'Children',
          people: partnership.children.map(child(partnership.family.id)),
        },
      ]),
      {
        key: 'siblings',
        title: 'Siblings',
        people: siblingsOf(tree, person).map(child(parentFamilyId)),
      },
    ].filter(({ people }) => people.length > 0);
  });

  protected disconnect({ person, familyId, leaverId }: Relative): void {
    if (!familyId) return;
    this.#document.edit(
      `${person.name} is no longer connected here, but still in the tree`,
      (records) => unlinkRelative(records, familyId, leaverId),
    );
  }
}
