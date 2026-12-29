import { Component, computed, inject, input } from '@angular/core';
import { MsrLinkOffIconComponent } from '@captains-chest/material-symbols-rounded-icons/link-off';
import { parentsOf, partnershipsOf, siblingsOf } from '../family-tree/functions';
import { Partnership, Person } from '../family-tree/models';
import { Sex } from '../family-tree/types';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { TranslationKey } from '../language/types';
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
  return marriage?.date ? translate('relatives.married', { date: marriage.date.text }) : '';
};

const parentRoles: Readonly<Record<Sex, TranslationKey>> = {
  male: 'common.father',
  female: 'common.mother',
  unknown: 'common.parent',
};

@Component({
  selector: 'app-relatives',
  imports: [MsrLinkOffIconComponent, PersonLink, Translate],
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
      role: translate(parentRoles[relative.sex]),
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
        title: translate('relatives.parents'),
        people: [father, mother].flatMap((relative) => (relative ? [parent(relative)] : [])),
      },
      ...partnerships.flatMap((partnership) => [
        {
          key: `${partnership.family.id}-partner`,
          title: translate('common.partner'),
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
              ? translate('relatives.childrenWith', { partner: partnership.partner.givenName })
              : translate('relatives.children'),
          people: partnership.children.map(child(partnership.family.id)),
        },
      ]),
      {
        key: 'siblings',
        title: translate('relatives.siblings'),
        people: siblingsOf(tree, person).map(child(parentFamilyId)),
      },
    ].filter(({ people }) => people.length > 0);
  });

  protected disconnect({ person, familyId, leaverId }: Relative): void {
    if (!familyId) return;
    this.#document.edit(
      translate('relatives.isNoLongerConnectedHere', { person: person.name }),
      (records) => unlinkRelative(records, familyId, leaverId),
    );
  }
}
