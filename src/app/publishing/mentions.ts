import { parentsIn, parentsOf, partnersOf, unknownName } from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { normaliseForSearch } from '../text/functions';
import { shortestTellingName, wordsAfterName, wordsBeforeName } from './constants';
import { NamedPerson } from './models';

interface Word {
  readonly text: string;
  readonly isCapitalised: boolean;
}

const wordsIn = (text: string): readonly Word[] =>
  [...text.matchAll(/\p{Letter}+/gu)].map(([word]) => ({
    text: normaliseForSearch(word),
    isCapitalised: /^\p{Uppercase_Letter}/u.test(word),
  }));

const textsIn = (text: string): readonly string[] => wordsIn(text).map((word) => word.text);

const readNames = ({ id, name, givenName, otherNames }: Person): NamedPerson => {
  const others = otherNames.map((other) => textsIn(other.name));
  const isKnown = name !== unknownName();
  return {
    id,
    givenNames: new Set([
      ...(isKnown ? textsIn(givenName) : []),
      ...others.flatMap((words) => (words.length > 1 ? words.slice(0, -1) : words)),
    ]),
    names: new Set([...(isKnown ? textsIn(name) : []), ...others.flat()]),
  };
};

const pairsOf = ({ givenNames, names }: NamedPerson): readonly string[] =>
  [...givenNames].flatMap((given) => [...names].map((name) => `${given} ${name}`));

const collectElders = (tree: FamilyTree, people: readonly NamedPerson[]): ReadonlySet<string> => {
  const relatives = people
    .flatMap(({ id }) => tree.people.get(id) ?? [])
    .flatMap((person) => [person, ...partnersOf(tree, person)]);
  const elders = new Set(relatives);
  for (const { parentFamilyIds, disprovedFamilyIds } of elders) {
    for (const familyId of [...parentFamilyIds, ...disprovedFamilyIds]) {
      const family = tree.families.get(familyId);
      for (const parent of family ? parentsIn(tree, family) : []) elders.add(parent);
    }
  }
  return new Set([...elders].map(({ id }) => id));
};

export type MentionFinder = (text: string) => boolean;

// Finds texts that name someone private. A name that public people share only counts when the
// private one is close family of those the text is about.
export const createMentionFinders = (
  tree: FamilyTree,
  isPrivate: (personId: string) => boolean,
): ((about: readonly Person[]) => MentionFinder) => {
  const byGivenName = new Map<string, NamedPerson[]>();
  const publicPairs = new Set<string>();
  for (const person of tree.people.values()) {
    const named = readNames(person);
    if (!isPrivate(person.id)) {
      for (const pair of pairsOf(named)) publicPairs.add(pair);
      continue;
    }
    for (const given of named.givenNames) {
      const namesakes = byGivenName.get(given);
      if (namesakes) namesakes.push(named);
      else byGivenName.set(given, [named]);
    }
  }

  // A text is likely to call the descendants of someone, or of their parents, by first name alone.
  const eldersOf = new Map<string, ReadonlySet<string>>();
  const isCloseTo = (people: readonly string[], given: string): boolean => {
    const elders = eldersOf.get(given) ?? collectElders(tree, byGivenName.get(given) ?? []);
    eldersOf.set(given, elders);
    return people.some((id) => elders.has(id));
  };

  return (about) => {
    const nearest = about.flatMap((person) => {
      const { father, mother } = parentsOf(tree, person);
      const disproved = person.disprovedFamilyIds.flatMap((id) => {
        const family = tree.families.get(id);
        return family ? parentsIn(tree, family) : [];
      });
      return [person, father, mother, ...disproved].flatMap((relative) => relative?.id ?? []);
    });
    const ownNames = new Set(about.flatMap((person) => [...readNames(person).names]));
    const isNamedAt = (words: readonly Word[], at: number): boolean => {
      const { text: given, isCapitalised } = words[at];
      const candidates = byGivenName.get(given);
      if (!candidates) return false;
      const around = words
        .slice(Math.max(0, at - wordsBeforeName), at + wordsAfterName + 1)
        .map(({ text }) => text)
        .filter((text) => text !== given);
      const isTelling =
        isCapitalised && given.length >= shortestTellingName && !ownNames.has(given);

      return candidates.some((candidate) => {
        const others = around.filter((text) => candidate.names.has(text));
        const isFullName =
          others.length > 0 && ![given, ...others].every((name) => ownNames.has(name));
        const isShared = others.every((name) => publicPairs.has(`${given} ${name}`));
        return (
          (isFullName && !isShared) || ((isFullName || isTelling) && isCloseTo(nearest, given))
        );
      });
    };

    return (text) => {
      const words = wordsIn(text);
      return words.some((_, at) => isNamedAt(words, at));
    };
  };
};
