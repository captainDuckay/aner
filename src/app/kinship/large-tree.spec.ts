import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { ancestorsOf, createRelationFinder } from './functions';

const generations = 60;

describe('a line where cousins marry in every generation', () => {
  it('is walked once per person, not once per path', () => {
    const lines = Array.from({ length: generations }, (_, level) => [
      `0 @M${level}@ INDI\n0 @W${level}@ INDI`,
      `0 @F${level}@ FAM\n1 HUSB @M${level + 1}@\n1 WIFE @W${level + 1}@\n1 CHIL @M${level}@\n1 CHIL @W${level}@`,
    ]).flat();
    const last = `0 @M${generations}@ INDI\n0 @W${generations}@ INDI`;
    const tree = buildFamilyTree(parseRecords([...lines, last].join('\n')));
    const start = [...tree.people.values()][0];
    expect(ancestorsOf(tree, start)).toHaveLength(1 + 2 * generations);
    expect(createRelationFinder(tree, start)([...tree.people.values()][1])).toBe('Sibling');
  });
});
