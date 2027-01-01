import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { createRelationFinder } from '../kinship/functions';
import { findLivingIds } from '../living/functions';
import { suggestStartPeople } from '../start-person/functions';
import { readStartPersonId } from '../tree-editing/functions';
import { OpenTree } from './models';

export const openTree = (
  gedcom: string,
  storedFiles: ReadonlySet<string> = new Set(),
): OpenTree & { readonly gedcom: string } => {
  const records = parseRecords(gedcom);
  const tree = buildFamilyTree(records);
  const start =
    tree.people.get(readStartPersonId(records) ?? '') ?? suggestStartPeople(tree)[0]?.person;
  return {
    gedcom,
    records,
    tree,
    start,
    living: findLivingIds(tree, 2026),
    storedFiles,
    relationOf: start ? createRelationFinder(tree, start) : () => '',
  };
};
