import { AgentProblem } from '../agent-answers/agent-problem';
import { markOf, nameBriefly, shorten, takePage, withoutEmpty } from '../agent-answers/functions';
import { Difference, MissingBranch, PersonDifferences } from '../comparison/models';
import { branchesPerAnswer, comparedPeoplePerAnswer, peoplePerBranch } from './constants';
import { OpenComparison } from './models';
import { ComparisonPart } from './types';

const isDisagreement = ({ kind }: Difference): boolean => kind === 'disagrees';

const keepOnly = (
  details: readonly PersonDifferences[],
  isWanted: (difference: Difference) => boolean,
): readonly PersonDifferences[] =>
  details
    .map(({ person, differences }) => ({ person, differences: differences.filter(isWanted) }))
    .filter(({ differences }) => differences.length > 0);

const listDetails = (
  { details }: OpenComparison,
  part: 'newDetails' | 'disagreements',
): readonly PersonDifferences[] =>
  keepOnly(details, (difference) => isDisagreement(difference) === (part === 'disagreements'));

const countDifferences = (details: readonly PersonDifferences[]): number =>
  details.reduce((count, { differences }) => count + differences.length, 0);

export const describeComparison = (open: OpenComparison) => {
  const { title, comparison } = open;
  const { pairs, branches, onlyHere, unconnected } = comparison;
  return {
    comparedWith: title,
    peopleInBoth: pairs.people.size,
    newPeople: branches.reduce((count, { people }) => count + people.length, 0),
    newDetails: countDifferences(listDetails(open, 'newDetails')),
    disagreements: countDifferences(listDetails(open, 'disagreements')),
    onlyInThisTree: onlyHere.length,
    leftOutBecauseNotConnected: unconnected.length,
  };
};

// Both sides are in the mark, so a difference is not taken when either of them has changed.
export const differenceIdOf = ({ key, mine, to }: Difference): string =>
  `${to.ownerId}/${markOf([key, mine])}`;

const describeBranch = ({ key, links, people }: MissingBranch) =>
  withoutEmpty({
    branchId: key,
    closest: links.slice(0, peoplePerBranch).map(({ person, relation, relative }) => ({
      newPersonId: person.id,
      name: person.name,
      lifespan: person.lifespan,
      relation,
      of: nameBriefly(relative),
    })),
    peopleCount: people.length,
    people: people
      .slice(0, peoplePerBranch)
      .map(({ name, lifespan }) => [name, lifespan].filter(Boolean).join(', ')),
  });

const describeDifferences = ({ person, differences }: PersonDifferences) => ({
  person: nameBriefly(person),
  differences: differences.map((difference) =>
    withoutEmpty({
      differenceId: differenceIdOf(difference),
      kind: difference.kind,
      what: difference.label,
      here: shorten(difference.mine),
      inTheOther: shorten(difference.theirs),
      cannotBeTaken: !difference.from || undefined,
    }),
  ),
});

export const listDifferences = (open: OpenComparison, part: ComparisonPart, offset: number) => {
  if (part === 'newPeople') {
    const { items, counts } = takePage(open.comparison.branches, offset, branchesPerAnswer);
    return { ...counts, branches: items.map(describeBranch) };
  }
  if (part === 'onlyInThisTree') {
    const { items, counts } = takePage(open.comparison.onlyHere, offset, peoplePerBranch);
    return { ...counts, people: items.map(nameBriefly) };
  }
  const { items, counts } = takePage(listDetails(open, part), offset, comparedPeoplePerAnswer);
  return { ...counts, people: items.map(describeDifferences) };
};

const checkAreFound = (
  wanted: readonly string[],
  found: ReadonlySet<string>,
  what: string,
): void => {
  const missing = wanted.filter((id) => !found.has(id));
  if (missing.length === 0) return;
  throw new AgentProblem(
    `There is no ${what} with the id ${missing.join(', ')}. It may have been taken already, or something has changed. Use listDifferences again.`,
  );
};

export const findDifferences = (
  { details }: OpenComparison,
  differenceIds: readonly string[],
): readonly Difference[] => {
  const byId = new Map(
    details
      .flatMap(({ differences }) => differences)
      .map((difference) => [differenceIdOf(difference), difference]),
  );
  checkAreFound(differenceIds, new Set(byId.keys()), 'difference');
  return [...new Set(differenceIds)].flatMap((id) => byId.get(id) ?? []);
};

export const findTakeable = (
  open: OpenComparison,
  differenceIds: readonly string[],
): readonly Difference[] => {
  const differences = findDifferences(open, differenceIds);
  const stuck = differences.find(({ from }) => !from);
  if (!stuck) return differences;
  throw new AgentProblem(
    `"${stuck.label}: ${stuck.theirs}" cannot be taken, because it would change who belongs to the family. Read the records, and use disconnectPeople and addPerson if the other tree is right.`,
  );
};

export const listNewDetails = (open: OpenComparison): readonly Difference[] =>
  listDetails(open, 'newDetails').flatMap(({ differences }) => differences);

export const findNewPeople = (
  { comparison: { branches } }: OpenComparison,
  branchIds: readonly string[],
  newPersonIds: readonly string[],
): readonly string[] => {
  const wanted = new Set(branchIds);
  const closest = new Set(branches.flatMap(({ links }) => links.map(({ person }) => person.id)));
  checkAreFound(branchIds, new Set(branches.map(({ key }) => key)), 'branch');
  checkAreFound(newPersonIds, closest, 'new person among the closest');
  const people = branches.filter(({ key }) => wanted.has(key)).flatMap((branch) => branch.people);
  return [...new Set([...people.map(({ id }) => id), ...newPersonIds])];
};
