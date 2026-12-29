import { kinshipWordsIn } from '../kinship-words/constants';
import { currentLanguage, currentLocale } from '../language/functions';
import { generationsInChart } from './constants';
import { CousinRelation } from './models';

const generations = Array.from({ length: generationsInChart }, (_, index) => index + 1);

// Two people who share a couple have two ways to inherit the same piece.
export const shareOfDna = (mine: number, theirs: number): number => 2 * 0.5 ** (mine + theirs);

export const listAncestors = (): readonly {
  readonly generation: number;
  readonly name: string;
}[] =>
  generations.map((generation) => ({
    generation,
    name: kinshipWordsIn[currentLanguage()].describeAncestor('unknown', '?'.repeat(generation)),
  }));

export const listRelations = (): readonly (readonly CousinRelation[])[] => {
  const { describeRelative } = kinshipWordsIn[currentLanguage()];
  const percent = new Intl.NumberFormat(currentLocale(), {
    style: 'percent',
    maximumFractionDigits: 2,
  });
  return generations.map((theirs) =>
    generations.map((mine) => ({
      key: `${mine}-${theirs}`,
      mine,
      theirs,
      other: describeRelative('unknown', { up: mine, down: theirs, side: '' }),
      you: describeRelative('unknown', { up: theirs, down: mine, side: '' }),
      sharedDna: percent.format(shareOfDna(mine, theirs)),
    })),
  );
};
