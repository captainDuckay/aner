import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { drawLifelines, isAliveIn } from './functions';

const tree = buildFamilyTree(
  parseRecords(
    [
      '0 @I1@ INDI\n1 NAME Child //\n1 BIRT\n2 DATE 1890\n1 FAMC @F1@',
      '0 @I2@ INDI\n1 NAME Father //\n1 BIRT\n2 DATE 1850\n1 CENS\n2 DATE 1901\n1 DEAT Y\n1 FAMS @F1@',
      '0 @I3@ INDI\n1 NAME Mother //\n1 FAMS @F1@\n1 FAMC @F2@',
      '0 @I4@ INDI\n1 NAME Grandmother //',
      '0 @F2@ FAM\n1 WIFE @I4@\n1 CHIL @I3@',
      '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@',
    ].join('\n'),
  ),
);
const [child] = tree.people.values();

describe('drawLifelines', () => {
  const chart = drawLifelines(tree, child, 2026);

  it('rounds the axis out to whole marks', () => {
    expect([chart.firstYear, chart.lastYear]).toEqual([1850, 1925]);
  });

  it('ends at the last known event when the death has no date', () => {
    const father = chart.groups[1].lifelines[0];
    expect(father).toMatchObject({ endYear: 1901, isEndKnown: false, left: 0 });
    expect(isAliveIn(father, 1900)).toBe(true);
    expect(isAliveIn(father, 1950)).toBe(false);
  });

  it('counts the birth of a child as a sign of life', () => {
    const mother = chart.groups[1].lifelines[1];
    expect(mother).toMatchObject({ startYear: 1890, endYear: 1890, isStartKnown: false });
  });

  it('lists people without any date apart', () => {
    expect(chart.undated.map(({ name }) => name)).toEqual(['Grandmother']);
  });

  it('keeps the axis readable when a tree goes far back, or has a year nobody has seen yet', () => {
    const records = [
      '0 @I1@ INDI\n1 NAME Child //\n1 BIRT\n2 DATE 1890\n1 DEAT\n2 DATE 19555\n1 FAMC @F1@',
      '0 @I2@ INDI\n1 NAME Father //\n1 BIRT\n2 DATE 420\n1 DEAT Y\n1 FAMS @F1@',
      '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
    ];
    const old = buildFamilyTree(parseRecords(records.join('\n')));
    const { marks, firstYear, lastYear } = drawLifelines(old, [...old.people.values()][0], 2026);
    expect([firstYear, lastYear]).toEqual([400, 1900]);
    expect(marks.map(({ year }) => year)).toEqual([400, 600, 800, 1000, 1200, 1400, 1600, 1800]);
  });
});
