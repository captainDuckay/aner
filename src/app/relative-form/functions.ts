import { holdsOnlyDisproved } from '../family-tree/functions';
import { Family, FamilyTree, Person } from '../family-tree/models';
import { Sex } from '../family-tree/types';
import { joinInWords, translate } from '../language/functions';
import { findFathersName } from '../patronyms/functions';
import { emptyPerson } from '../tree-editing/constants';
import { PersonDraft } from '../tree-editing/models';
import { Relation } from '../tree-editing/types';

const titles: Readonly<Record<Relation, (name: string) => string>> = {
  father: (name) => translate('relativeForm.addFatherOf', { name }),
  mother: (name) => translate('relativeForm.addMotherOf', { name }),
  partner: (name) => translate('relativeForm.addPartnerOf', { name }),
  child: (name) => translate('relativeForm.addChildOf', { name }),
  sibling: (name) => translate('relativeForm.addBrotherOrSisterOf', { name }),
  associate: (name) => translate('relativeForm.addSomeoneAround', { name }),
};

export const titleFor = (person: Person, relation: Relation): string =>
  titles[relation](person.givenName || person.name);

const surnameOfFather = (tree: FamilyTree, familyId: string | undefined): string =>
  tree.people.get(tree.families.get(familyId ?? '')?.fatherId ?? '')?.surname ?? '';

export const suggestDraft = (
  tree: FamilyTree,
  person: Person,
  relation: Relation,
  familyId: string | undefined,
): PersonDraft => {
  const fathersName = findFathersName(person);
  if (relation === 'father' && fathersName) {
    return { ...emptyPerson, sex: 'male', givenName: fathersName };
  }
  const sexes: Partial<Record<Relation, Sex>> = { father: 'male', mother: 'female' };
  const surnames: Readonly<Record<Relation, string>> = {
    father: person.surname,
    mother: '',
    partner: '',
    associate: '',
    sibling: person.surname,
    child: surnameOfFather(tree, familyId) || (person.sex === 'male' ? person.surname : ''),
  };
  return { ...emptyPerson, sex: sexes[relation] ?? 'unknown', surname: surnames[relation] };
};

export const familiesWithoutPartner = (tree: FamilyTree, person: Person): readonly Family[] =>
  person.partnerFamilyIds.flatMap((id) => {
    const family = tree.families.get(id);
    return family && !(family.fatherId && family.motherId) && !holdsOnlyDisproved(family)
      ? [family]
      : [];
  });

export const namesOfChildren = (tree: FamilyTree, family: Family | undefined): string =>
  joinInWords((family?.childIds ?? []).flatMap((id) => tree.people.get(id)?.givenName ?? []));
