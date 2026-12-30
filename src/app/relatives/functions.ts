import {
  associatedWith,
  countSharedParents,
  describeAssociate,
  describeAssociateBack,
  describeParent,
  kindOfParent,
  otherSiblingsOf,
  parentKindsOf,
  parentsIn,
  partnershipsOf,
  siblingsOf,
} from '../family-tree/functions';
import { Associate, Family, FamilyTree, Partnership, Person } from '../family-tree/models';
import { kinshipWordsIn } from '../kinship-words/constants';
import { currentLanguage, translate } from '../language/functions';
import { removeChildAt, unlinkRelative } from '../tree-editing/functions';
import { RecordChange } from '../tree-editing/types';
import { bondLabels } from './constants';
import { Bond, Relative, RelativeGroup } from './models';

const describeBond = (child: Person, family: Family, parentId: string): Bond => {
  const { father, mother } = parentKindsOf(child, family.id);
  return {
    familyId: family.id,
    childId: child.id,
    slot: family.fatherId === parentId ? 'father' : 'mother',
    kinds: {
      father: family.fatherId ? father : undefined,
      mother: family.motherId ? mother : undefined,
    },
  };
};

const describeMarriage = ({ family }: Partnership): string => {
  const marriage = family.events.find(({ tag }) => tag === 'MARR');
  return marriage?.date ? translate('relatives.married', { date: marriage.date.text }) : '';
};

const leaveFamily =
  (familyId: string, personId: string): RecordChange =>
  (records) =>
    unlinkRelative(records, familyId, personId);

const listParents = (
  tree: FamilyTree,
  person: Person,
  family: Family | undefined,
): readonly Relative[] =>
  family
    ? parentsIn(tree, family).map((parent) => ({
        key: parent.id,
        person: parent,
        role: describeParent(parent, kindOfParent(person, family, parent.id)),
        bond: describeBond(person, family, parent.id),
        detach: leaveFamily(family.id, parent.id),
      }))
    : [];

const listChildren = (person: Person, { family, children }: Partnership): readonly Relative[] =>
  children.map((child) => {
    const kind = kindOfParent(child, family, person.id);
    return {
      key: child.id,
      person: child,
      role: kind === 'birth' ? '' : translate(bondLabels[kind]),
      bond: describeBond(child, family, person.id),
      detach: leaveFamily(family.id, child.id),
    };
  });

const listPartner = (person: Person, partnership: Partnership): readonly Relative[] =>
  partnership.partner
    ? [
        {
          key: partnership.partner.id,
          person: partnership.partner,
          role: describeMarriage(partnership),
          bond: undefined,
          detach: leaveFamily(partnership.family.id, person.id),
        },
      ]
    : [];

const listAssociates = (tree: FamilyTree, person: Person): readonly Relative[] => {
  const describeTie = (
    owner: Person,
    { index }: Associate,
    other: Person,
    role: string,
  ): Relative => ({
    key: `${owner.id}-${other.id}-${role}`,
    person: other,
    role,
    bond: undefined,
    detach: index === undefined ? undefined : (records) => removeChildAt(records, owner.id, index),
  });
  return [
    ...person.associates.flatMap((associate) => {
      const other = tree.people.get(associate.personId);
      return other
        ? [describeTie(person, associate, other, describeAssociate(other, associate))]
        : [];
    }),
    ...associatedWith(tree, person).map(({ person: owner, associate }) =>
      describeTie(owner, associate, owner, describeAssociateBack(associate)),
    ),
  ];
};

export const listRelatives = (tree: FamilyTree, person: Person): readonly RelativeGroup[] => {
  const partnerships = partnershipsOf(tree, person);
  const [parentFamily, ...otherFamilies] = person.parentFamilyIds.map((id) =>
    tree.families.get(id),
  );
  const parents = listParents(tree, person, parentFamily);
  const known = new Set(parents.map(({ key }) => key));
  return [
    {
      key: 'parents',
      title: translate('relatives.parents'),
      parentFamilyId: parentFamily?.id,
      people: parents,
    },
    ...otherFamilies.map((family) => ({
      key: `${family?.id}-parents`,
      title: translate('relatives.otherParents'),
      parentFamilyId: family?.id,
      people: listParents(tree, person, family).filter(({ key }) => !known.has(key)),
    })),
    ...partnerships.flatMap((partnership) => [
      {
        key: `${partnership.family.id}-partner`,
        title: translate('common.partner'),
        people: listPartner(person, partnership),
      },
      {
        key: `${partnership.family.id}-children`,
        title:
          partnerships.length > 1 && partnership.partner
            ? translate('relatives.childrenWith', { partner: partnership.partner.givenName })
            : translate('relatives.children'),
        people: listChildren(person, partnership),
      },
    ]),
    {
      key: 'siblings',
      title: translate('relatives.siblings'),
      people: siblingsOf(tree, person).map((sibling) => ({
        key: sibling.id,
        person: sibling,
        role: '',
        bond: undefined,
        detach: parentFamily && leaveFamily(parentFamily.id, sibling.id),
      })),
    },
    {
      key: 'other-siblings',
      title: translate('relatives.otherSiblings'),
      people: otherSiblingsOf(tree, person).map((sibling) => ({
        key: sibling.id,
        person: sibling,
        role:
          countSharedParents(tree, person, sibling) > 0
            ? kinshipWordsIn[currentLanguage()].describeHalfSibling(sibling.sex)
            : kinshipWordsIn[currentLanguage()].describeStepSibling(sibling.sex),
        bond: undefined,
        detach: undefined,
      })),
    },
    {
      key: 'associates',
      title: translate('relatives.others'),
      people: listAssociates(tree, person),
    },
  ].filter(({ people }) => people.length > 0);
};
