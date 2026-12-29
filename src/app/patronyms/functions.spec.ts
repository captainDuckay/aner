import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { findFathersName } from './functions';

const fatherOf = (surname: string, born: string, sex = 'M') => {
  const tree = buildFamilyTree(
    parseRecords(`0 @I1@ INDI\n1 NAME Somebody /${surname}/\n1 SEX ${sex}\n1 BIRT\n2 DATE ${born}`),
  );
  return findFathersName([...tree.people.values()][0]);
};

describe('findFathersName', () => {
  it.each([
    ['Jensdatter', 'Jens'],
    ['Pedersdatter', 'Peder'],
    ['Lauridsdatter', 'Laurids'],
    ['Andersdotter', 'Anders'],
    ['Olsdatter', 'Ole'],
    ['Olesdatter', 'Ole'],
    ['Olsdtr.', 'Ole'],
    ['Lasdatter', 'Lasse'],
    ['Mattsdotter', 'Matts'],
    ['Guttormsdatter', 'Guttorm'],
    ['Olsdotter', 'Olof'],
    ['Laursdatter', 'Laurs'],
    ['Laustdatter', 'Laust'],
    ['Truelsdatter', 'Truels'],
    ['Monsdatter', 'Mons'],
    ['Bosdatter', 'Bo'],
    ['Eivindsdatter', 'Eivind'],
    ['Olsson', 'Olof'],
    ['Laursen', 'Laurs'],
    ['Andresen', 'Andres'],
    ['Davidsson', 'David'],
    ['Chrestensen', 'Chresten'],
    ['Gravesen', undefined],
    ['Graversen', 'Gravers'],
    ['Jensen', 'Jens'],
    ['Andersen', 'Anders'],
    ['Pedersen', 'Peder'],
    ['Rasmussen', 'Rasmus'],
    ['Olsen', 'Ole'],
    ['Thomsen', 'Thomas'],
    ['Nissen', 'Nis'],
    ['Johansson', 'Johan'],
    ['Persson', 'Per'],
    ['Bjerre Mikkelsen', 'Mikkel'],
  ])('%s was a child of %s', (surname, father) => {
    expect(fatherOf(surname, '1790')).toBe(father);
  });

  it.each([
    ['Jensen', '1880'],
    ['Johnson', '1790'],
    ['Davidson', '1790'],
    ['Adamson', '1790'],
    ['Essen', '1790'],
    ['Achsdatter', '1790'],
    ['Sigurðardóttir', '1790'],
    ['Lund', '1790'],
  ])('%s, born %s, says nothing about the father', (surname, born) => {
    expect(fatherOf(surname, born)).toBeUndefined();
  });

  it('takes a married name for what it is', () => {
    expect(fatherOf('Jensen', '1790', 'F')).toBeUndefined();
  });

  it('trusts a name for daughters at any time', () => {
    expect(fatherOf('Hansdatter', '1860')).toBe('Hans');
  });
});
