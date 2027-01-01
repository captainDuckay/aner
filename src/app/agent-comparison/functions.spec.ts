import { describe, expect, it } from 'vite-plus/test';
import { compareTrees } from '../comparison/functions';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import {
  describeComparison,
  differenceIdOf,
  findDifferences,
  findNewPeople,
  findTakeable,
  listDifferences,
  listNewDetails,
} from './functions';
import { OpenComparison } from './models';

const treeOf = (...records: readonly string[]) => buildFamilyTree(parseRecords(records.join('\n')));

const nora = '0 @I1@ INDI\n1 NAME Nora /Berg/\n1 SEX F\n1 BIRT\n2 DATE 4 JUN 1988\n1 FAMC @F1@';
const mine = treeOf(
  nora,
  '0 @I2@ INDI\n1 NAME Emil /Berg/\n1 SEX M\n1 BIRT\n2 DATE 1902\n1 DEAT\n2 DATE 1979\n1 FAMS @F1@',
  '0 @I3@ INDI\n1 NAME Only /Here/',
  '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
);
const theirs = treeOf(
  nora,
  '0 @I2@ INDI\n1 NAME Emil /Berg/\n1 SEX M\n1 BIRT\n2 DATE 12 MAY 1902\n1 DEAT\n2 DATE 1980\n1 FAMS @F1@\n1 FAMC @F2@',
  '0 @I7@ INDI\n1 NAME Oskar /Berg/\n1 SEX M\n1 FAMS @F2@\n1 FAMC @F3@',
  '0 @I8@ INDI\n1 NAME Lars /Berg/\n1 SEX M\n1 FAMS @F3@',
  '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
  '0 @F2@ FAM\n1 HUSB @I7@\n1 CHIL @I2@',
  '0 @F3@ FAM\n1 HUSB @I8@\n1 CHIL @I7@',
);
const compare = (title: string, here: typeof mine, there: typeof mine): OpenComparison => {
  const comparison = compareTrees(here, there, new Set(), new Set());
  return { title, comparison, details: comparison.details };
};
const open = compare('Cousin', mine, theirs);
const idsOf = ({ details }: OpenComparison, isDisagreement: boolean) =>
  details
    .flatMap(({ differences }) => differences)
    .filter(({ kind }) => (kind === 'disagrees') === isDisagreement)
    .map(differenceIdOf);

describe('what an agent can read in a comparison', () => {
  it('counts every part, and lists it', () => {
    expect(describeComparison(open)).toEqual({
      comparedWith: 'Cousin',
      peopleInBoth: 2,
      newPeople: 2,
      newDetails: 1,
      disagreements: 1,
      onlyInThisTree: 1,
      leftOutBecauseNotConnected: 0,
    });
    expect(listDifferences(open, 'newPeople', 0)).toMatchObject({
      branches: [
        {
          peopleCount: 2,
          closest: [{ newPersonId: 'I7', relation: 'Father', of: { id: 'I2' } }],
          people: ['Oskar Berg', 'Lars Berg'],
        },
      ],
    });
    const death = { what: 'Death', here: '1979', inTheOther: '1980' };
    expect(listDifferences(open, 'disagreements', 0)).toMatchObject({
      people: [{ person: { id: 'I2' }, differences: [death] }],
    });
    expect(listDifferences(open, 'onlyInThisTree', 0)).toMatchObject({ people: [{ id: 'I3' }] });
  });

  it('takes whole branches or only the closest, and nobody who would stand alone', () => {
    const [{ key }] = open.comparison.branches;
    expect(findNewPeople(open, [key], [])).toEqual(['I7', 'I8']);
    expect(findNewPeople(open, [], ['I7'])).toEqual(['I7']);
    expect(() => findNewPeople(open, [], ['I8'])).toThrow('closest');
    expect(() => findNewPeople(open, ['I9'], [])).toThrow('listDifferences');
  });

  it('finds a difference by its id, until what is here has changed', () => {
    const ids = idsOf(open, true);
    expect(findDifferences(open, ids)).toMatchObject([{ mine: '1979', theirs: '1980' }]);
    expect(listNewDetails(open)).toEqual(findTakeable(open, idsOf(open, false)));
    const changed = {
      ...open,
      details: open.details.map(({ person, differences }) => ({
        person,
        differences: differences.map((difference) => ({ ...difference, mine: '1981' })),
      })),
    };
    expect(() => findDifferences(changed, ids)).toThrow('listDifferences');
  });

  it('does not take another father, because that changes the family', () => {
    const fatherNamed = (name: string) =>
      treeOf(
        nora,
        `0 @I2@ INDI\n1 NAME ${name}\n1 SEX M\n1 FAMS @F1@`,
        '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
      );
    const fathers = compare('Cousin', fatherNamed('Emil /Berg/'), fatherNamed('Søren /Krogh/'));
    const ids = idsOf(fathers, true);
    expect(ids).toHaveLength(1);
    expect(() => findTakeable(fathers, ids)).toThrow('disconnectPeople');
  });
});
