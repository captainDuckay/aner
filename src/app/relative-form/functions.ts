import { Family, FamilyTree, Person } from '../family-tree/models';
import { Sex } from '../family-tree/types';
import { joinInWords } from '../text/functions';
import { emptyPerson } from '../tree-editing/constants';
import { PersonDraft } from '../tree-editing/models';
import { Relation } from '../tree-editing/types';

const relationNouns: Readonly<Record<Relation, string>> = {
  father: 'father',
  mother: 'mother',
  partner: 'partner',
  child: 'child',
  sibling: 'brother or sister',
};

export const titleFor = (person: Person, relation: Relation): string => {
  const noun = relationNouns[relation];
  const name = person.givenName || person.name;
  return relation === 'father' || relation === 'mother'
    ? `Add the ${noun} of ${name}`
    : `Add a ${noun} of ${name}`;
};

const surnameOfFather = (tree: FamilyTree, familyId: string | undefined): string =>
  tree.people.get(tree.families.get(familyId ?? '')?.fatherId ?? '')?.surname ?? '';

export const suggestDraft = (
  tree: FamilyTree,
  person: Person,
  relation: Relation,
  familyId: string | undefined,
): PersonDraft => {
  const sexes: Partial<Record<Relation, Sex>> = { father: 'male', mother: 'female' };
  const surnames: Readonly<Record<Relation, string>> = {
    father: person.surname,
    mother: '',
    partner: '',
    sibling: person.surname,
    child: surnameOfFather(tree, familyId) || (person.sex === 'male' ? person.surname : ''),
  };
  return { ...emptyPerson, sex: sexes[relation] ?? 'unknown', surname: surnames[relation] };
};

export const familiesWithoutPartner = (tree: FamilyTree, person: Person): readonly Family[] =>
  person.partnerFamilyIds.flatMap((id) => {
    const family = tree.families.get(id);
    return family && !(family.fatherId && family.motherId) ? [family] : [];
  });

export const namesOfChildren = (tree: FamilyTree, family: Family | undefined): string =>
  joinInWords((family?.childIds ?? []).flatMap((id) => tree.people.get(id)?.givenName ?? []));
