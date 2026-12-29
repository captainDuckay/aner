import { parentsOf, partnershipsOf } from '../family-tree/functions';
import { FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { joinInWords } from '../text/functions';
import { ContrastRow } from './models';

const isDefined = <T>(value: T | undefined): value is T => value !== undefined;

const describeEvent = (event: LifeEvent | undefined): string =>
  [event?.date?.text, event?.place].filter(Boolean).join(', ');

const describe = (tree: FamilyTree, person: Person): ReadonlyMap<string, string> => {
  const { father, mother } = parentsOf(tree, person);
  const partnerships = partnershipsOf(tree, person);
  const events = [...person.events, ...partnerships.flatMap(({ family }) => family.events)];
  const sources = person.citations.length + events.flatMap(({ citations }) => citations).length;
  const names = (people: readonly (Person | undefined)[]) =>
    joinInWords(people.filter(isDefined).map(({ name }) => name));
  return new Map([
    [translate('common.born'), describeEvent(person.birth)],
    [translate('common.died'), describeEvent(person.death)],
    [translate('mergeForm.parents'), names([father, mother])],
    [translate('mergeForm.partners'), names(partnerships.map(({ partner }) => partner))],
    [
      translate('mergeForm.children'),
      joinInWords(
        partnerships.flatMap(({ children }) => children.map(({ givenName }) => givenName)),
      ),
    ],
    [translate('mergeForm.sources'), sources > 0 ? String(sources) : ''],
  ]);
};

export const contrast = (
  tree: FamilyTree,
  people: readonly [Person, Person],
): readonly ContrastRow[] => {
  const [first, second] = people.map((person) => describe(tree, person));
  return [...first.keys()].flatMap((label) => {
    const values = [first, second].map((described) => described.get(label) ?? '');
    return values.some(Boolean) ? [{ label, values, isSame: values[0] === values[1] }] : [];
  });
};
