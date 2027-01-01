import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree, withChosenParents } from '../family-tree/functions';
import { Person } from '../family-tree/models';
import { parseRecords } from '../gedcom/functions';
import { cardSizes } from './constants';
import { drawChart, revealAncestor } from './functions';
import { Chart, ChartOptions } from './models';
import { ChartKind, Orientation } from './types';

const descendingFamilies = (count: number): string =>
  Array.from({ length: count }, (_, index) => {
    const [father, mother] = [index * 2 + 2, index * 2 + 3];
    return [
      `0 @I${father}@ INDI\n1 NAME F${father} //\n1 FAMS @F${index + 1}@\n1 FAMC @F${father}@`,
      `0 @I${mother}@ INDI\n1 NAME M${mother} //\n1 FAMS @F${index + 1}@\n1 FAMC @F${mother}@`,
      `0 @F${index + 1}@ FAM\n1 HUSB @I${father}@\n1 WIFE @I${mother}@\n1 CHIL @I${index + 1}@`,
    ].join('\n');
  }).join('\n');

const familyCount = 12;
const tree = buildFamilyTree(
  parseRecords(`0 @I1@ INDI\n1 NAME Start //\n1 FAMC @F1@\n${descendingFamilies(familyCount)}`),
);

const personWithId = (id: string): Person => {
  const person = tree.people.get(id);
  if (!person) throw new Error(`No person ${id}`);
  return person;
};

const options = (orientation: Orientation, generations = 9): ChartOptions => ({
  orientation,
  generations,
  toggledKeys: new Set(),
});

const overlappingPairs = ({ cards }: Chart, orientation: Orientation) => {
  const { width, height } = cardSizes[orientation];
  return cards.flatMap((a, index) =>
    cards
      .slice(index + 1)
      .filter((b) => Math.abs(a.x - b.x) < width && Math.abs(a.y - b.y) < height)
      .map((b) => [a.key, b.key]),
  );
};

describe('drawChart', () => {
  it.each(
    (['ancestors', 'hourglass', 'descendants'] as const).flatMap((kind: ChartKind) =>
      (['horizontal', 'vertical'] as const).map((orientation) => [kind, orientation] as const),
    ),
  )('never overlaps cards in a %s %s chart', (kind, orientation) => {
    const chart = drawChart(kind, tree, personWithId('I5'), options(orientation));
    expect(chart.cards.length).toBeGreaterThan(2);
    expect(overlappingPairs(chart, orientation)).toEqual([]);
  });

  it('shows every ancestor and keeps the centre person on the origin', () => {
    const chart = drawChart('ancestors', tree, personWithId('I1'), options('horizontal'));
    expect(chart.cards.filter(({ person }) => person)).toHaveLength(tree.people.size);
    const centreCard = chart.cards.find(({ role }) => role === 'centre');
    expect(centreCard?.x).toBe(-cardSizes.horizontal.width / 2);
    expect(centreCard?.y).toBe(-cardSizes.horizontal.height / 2);
  });

  it('hides generations past the limit, counts them, and opens one on request', () => {
    const closed = drawChart('ancestors', tree, personWithId('I1'), options('horizontal', 1));
    expect(closed.cards).toHaveLength(3);
    const toggle = closed.cards.find(({ person }) => person?.id === 'I2')?.toggles[0];
    expect(toggle).toMatchObject({ isOpen: false, hiddenCount: 14 });

    const opened = drawChart('ancestors', tree, personWithId('I1'), {
      ...options('horizontal', 1),
      toggledKeys: new Set([toggle?.key ?? '']),
    });
    expect(opened.cards).toHaveLength(5);
  });

  it('opens the way to an ancestor that is hidden', () => {
    const start = personWithId('I1');
    const base = options('horizontal', 1);
    const toggledKeys = revealAncestor(tree, start, 'I16', base);
    const chart = drawChart('ancestors', tree, start, { ...base, toggledKeys });
    expect(chart.cards.some(({ person }) => person?.id === 'I16')).toBe(true);
  });

  it('marks an unknown parent when only one parent is known', () => {
    const lonely = buildFamilyTree(
      parseRecords(
        '0 @I1@ INDI\n1 FAMC @F1@\n0 @I2@ INDI\n1 FAMS @F1@\n0 @F1@ FAM\n1 WIFE @I2@\n1 CHIL @I1@',
      ),
    );
    const [start] = lonely.people.values();
    const chart = drawChart('ancestors', lonely, start, options('horizontal'));
    expect(chart.cards.filter(({ person }) => !person)).toMatchObject([
      { missing: { childId: 'I1', relation: 'father' } },
    ]);
  });

  it('offers empty places for parents at the start person, and elsewhere on request', () => {
    const alone = buildFamilyTree(parseRecords('0 @I1@ INDI\n1 NAME Start //'));
    const [start] = alone.people.values();
    const shownIn = (chart: Chart) => chart.cards.filter(({ missing }) => missing).length;
    expect(shownIn(drawChart('ancestors', alone, start, options('horizontal')))).toBe(2);

    const closed = drawChart('ancestors', tree, personWithId('I1'), options('horizontal'));
    const toggle = closed.cards
      .flatMap(({ toggles }) => toggles)
      .find(({ addsParents }) => addsParents);
    const opened = drawChart('ancestors', tree, personWithId('I1'), {
      ...options('horizontal'),
      toggledKeys: new Set([toggle?.key ?? '']),
    });
    expect([shownIn(closed), shownIn(opened)]).toEqual([0, 2]);
  });

  it('offers no empty places for parents to someone who can only look', () => {
    const onlyMother = buildFamilyTree(
      parseRecords(
        '0 @I1@ INDI\n1 FAMC @F1@\n0 @I2@ INDI\n1 FAMS @F1@\n0 @F1@ FAM\n1 WIFE @I2@\n1 CHIL @I1@',
      ),
    );
    const [start] = onlyMother.people.values();
    const { cards } = drawChart('ancestors', onlyMother, start, {
      ...options('horizontal'),
      offersParents: false,
    });
    expect(cards.map(({ person }) => person?.id)).toEqual(['I1', 'I2']);
    expect(cards.flatMap(({ toggles }) => toggles).some(({ addsParents }) => addsParents)).toBe(
      false,
    );
  });

  it('offers the other parents where the parents are shown', () => {
    const adopted = buildFamilyTree(
      parseRecords(
        [
          '0 @I1@ INDI\n1 FAMC @F1@\n1 FAMC @F2@\n2 PEDI adopted',
          '0 @I2@ INDI\n0 @I3@ INDI',
          '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@\n0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I1@',
        ].join('\n'),
      ),
    );
    const offeredIn = (kind: ChartKind, chosen: string) => {
      const shown = withChosenParents(adopted, new Map([['I1', chosen]]));
      const [start] = shown.people.values();
      const { cards, links } = drawChart(kind, shown, start, options('vertical'));
      return {
        offered: cards.flatMap(({ otherParents }) => otherParents?.familyId ?? []),
        hasDashes: links.some(({ isByBirth }) => !isByBirth),
      };
    };
    for (const kind of ['ancestors', 'hourglass'] as const) {
      expect(offeredIn(kind, 'F1')).toEqual({ offered: ['F2'], hasDashes: false });
      expect(offeredIn(kind, 'F2')).toEqual({ offered: ['F1'], hasDashes: true });
    }
    expect(offeredIn('descendants', 'F1').offered).toEqual([]);
  });

  it('tells which links are uncertain, from above and from below', () => {
    const doubted = buildFamilyTree(
      parseRecords(
        [
          '0 @I1@ INDI\n1 FAMC @F1@\n2 STAT challenged',
          '0 @I2@ INDI\n1 FAMS @F1@\n1 FAMC @F2@\n0 @I3@ INDI\n1 FAMS @F2@',
          '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@\n0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I2@',
        ].join('\n'),
      ),
    );
    const [child, , grandfather] = doubted.people.values();
    const uncertainIn = (kind: ChartKind, person: Person) =>
      drawChart(kind, doubted, person, { ...options('vertical'), offersParents: false })
        .links.filter(({ isUncertain }) => isUncertain)
        .map(({ key }) => key);
    expect(uncertainIn('ancestors', child)).toEqual(['link:up:f']);
    expect(uncertainIn('descendants', grandfather)).toEqual(['link:down:I3/I2/I1']);
  });

  it('stops when a person is recorded as their own ancestor', () => {
    const looped = buildFamilyTree(
      parseRecords('0 @I1@ INDI\n1 FAMC @F1@\n1 FAMS @F1@\n0 @F1@ FAM\n1 HUSB @I1@\n1 CHIL @I1@'),
    );
    const [start] = looped.people.values();
    expect(() => drawChart('hourglass', looped, start, options('vertical'))).not.toThrow();
  });
});
