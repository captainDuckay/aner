import { Person } from '../family-tree/models';
import { normaliseForSearch } from '../text/functions';

// Who types "Vader" would not know why Anakin Skywalker is found.
export const findOtherName = (
  { name, lifespan, otherNames }: Pick<Person, 'name' | 'lifespan' | 'otherNames'>,
  words: readonly string[],
): string | undefined => {
  const shown = normaliseForSearch(`${name} ${lifespan}`);
  const unexplained = words.filter((word) => !shown.includes(word));
  return unexplained.length > 0
    ? otherNames.find((other) =>
        unexplained.some((word) => normaliseForSearch(other).includes(word)),
      )
    : undefined;
};
