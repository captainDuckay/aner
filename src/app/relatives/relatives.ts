import { Component, computed, inject, input } from '@angular/core';
import { MsrLinkOffIconComponent } from '@captains-chest/material-symbols-rounded-icons/link-off';
import { parentKinds } from '../family-tree/constants';
import {
  describeParent,
  kindOfParent,
  parentsIn,
  partnershipsOf,
  siblingsOf,
} from '../family-tree/functions';
import { Partnership, Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { Translate } from '../language/translate';
import { PersonLink } from '../person-link/person-link';
import { TreeDocument } from '../tree-document/tree-document';
import { setParentKinds, unlinkRelative } from '../tree-editing/functions';
import { TreeStore } from '../tree-store/tree-store';
import { bondLabels } from './constants';
import { describeBond, describeMarriage } from './functions';
import { Relative, RelativeGroup } from './models';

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

  protected readonly kinds = parentKinds.map((kind) => ({
    kind,
    label: translate(bondLabels[kind]),
  }));

  readonly #document = inject(TreeDocument);
  readonly #store = inject(TreeStore);

  protected readonly groups = computed<readonly RelativeGroup[]>(() => {
    const [tree, person] = [this.#store.tree(), this.person()];
    if (!tree) return [];
    const partnerships = partnershipsOf(tree, person);
    const parentsInFamily = (familyId: string): readonly Relative[] => {
      const family = tree.families.get(familyId);
      if (!family) return [];
      return parentsIn(tree, family).map((parent) => {
        const kind = kindOfParent(person, family, parent.id);
        return {
          person: parent,
          role: describeParent(parent, kind),
          familyId,
          leaverId: parent.id,
          bond: describeBond(person, family, parent.id),
        };
      });
    };
    const childIn =
      ({ family }: Partnership) =>
      (child: Person): Relative => {
        const kind = kindOfParent(child, family, person.id);
        return {
          person: child,
          role: kind === 'birth' ? '' : translate(bondLabels[kind]),
          familyId: family.id,
          leaverId: child.id,
          bond: describeBond(child, family, person.id),
        };
      };
    const [parentFamilyId, ...otherFamilyIds] = person.parentFamilyIds;
    const parents = parentsInFamily(parentFamilyId);
    const firstParents = new Set(parents.map(({ person: { id } }) => id));
    return [
      {
        key: 'parents',
        title: translate('relatives.parents'),
        people: parents,
      },
      ...otherFamilyIds.map((familyId) => ({
        key: `${familyId}-parents`,
        title: translate('relatives.otherParents'),
        people: parentsInFamily(familyId).filter(
          ({ person: parent }) => !firstParents.has(parent.id),
        ),
      })),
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
                  bond: undefined,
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
          people: partnership.children.map(childIn(partnership)),
        },
      ]),
      {
        key: 'siblings',
        title: translate('relatives.siblings'),
        people: siblingsOf(tree, person).map((sibling) => ({
          person: sibling,
          role: '',
          familyId: parentFamilyId,
          leaverId: sibling.id,
          bond: undefined,
        })),
      },
    ].filter(({ people }) => people.length > 0);
  });

  protected changeKind({ familyId, bond }: Relative, kind: string): void {
    const next = parentKinds.find((known) => known === kind);
    if (!familyId || !bond || !next) return;
    this.#document.edit(translate('relatives.connectionChanged'), (records) =>
      setParentKinds(
        records,
        { familyId, childId: bond.childId },
        { ...bond.kinds, [bond.slot]: next },
      ),
    );
  }

  protected disconnect({ person, familyId, leaverId }: Relative): void {
    if (!familyId) return;
    this.#document.edit(
      translate('relatives.isNoLongerConnectedHere', { person: person.name }),
      (records) => unlinkRelative(records, familyId, leaverId),
    );
  }
}
