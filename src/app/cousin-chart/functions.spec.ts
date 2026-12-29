import { describe, expect, it } from 'vite-plus/test';
import { listAncestors, listRelations, shareOfDna } from './functions';

const find = (key: string) =>
  listRelations()
    .flat()
    .find((relation) => relation.key === key);

describe('listRelations', () => {
  it('tells what two people are to each other, seen from both', () => {
    expect(find('2-3')).toMatchObject({
      other: '1st cousin once removed',
      you: '1st cousin once removed',
      sharedDna: '6.25%',
    });
    expect(find('1-2')).toMatchObject({ other: 'Nephew or niece', you: 'Uncle or aunt' });
    expect(find('3-3')).toMatchObject({ other: '2nd cousin', you: '2nd cousin' });
  });

  it('names the ancestor they share', () => {
    expect(listAncestors().map(({ name }) => name)).toEqual([
      'Parent',
      'Grandparent',
      'Great-grandparent',
      '2× great-grandparent',
      '3× great-grandparent',
      '4× great-grandparent',
    ]);
  });
});

describe('shareOfDna', () => {
  it('is a half for siblings and an eighth for cousins', () => {
    expect([shareOfDna(1, 1), shareOfDna(1, 2), shareOfDna(2, 2)]).toEqual([0.5, 0.25, 0.125]);
  });
});
