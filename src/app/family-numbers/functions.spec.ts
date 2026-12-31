import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { countGivenNames, countSurnames, findFamilyRecords, measureLifespans } from './functions';

const now = new Date(2026, 5, 1);

const person = (id: string, name: string, sex: string, born: string, died: string, links = '') =>
  `0 @${id}@ INDI\n1 NAME ${name}\n1 SEX ${sex}\n1 BIRT\n2 DATE ${born}\n${
    died ? `1 DEAT\n2 DATE ${died}\n` : ''
  }${links}`;

const tree = buildFamilyTree(
  parseRecords(
    [
      '0 HEAD\n',
      person('I1', 'Anne Marie /Holm/', 'F', '1830', '1910', '1 FAMS @F1@\n'),
      person('I2', 'Jens /Holm/', 'M', '1820', '1890', '1 FAMS @F1@\n'),
      person('I3', 'Anne /Holm/', 'F', '1852', '1855', '1 FAMC @F1@\n'),
      person('I4', 'Peder /Holm/', 'M', '1870', '1940', '1 FAMC @F1@\n'),
      person('I5', 'Karl /Berg/', 'M', 'ABT 1780', '1899'),
      person('I6', 'Ida /Berg/', 'F', '1960', '1980'),
      '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I1@\n1 CHIL @I3@\n1 CHIL @I4@\n1 MARR\n2 DATE 1850\n',
      '0 TRLR',
    ].join(''),
  ),
);

describe('measureLifespans', () => {
  it('averages the age at death for every fifty years of births', () => {
    expect(measureLifespans(tree, now)).toEqual({
      periods: [
        { start: 1800, era: 'common', average: 75, count: 2 },
        { start: 1850, era: 'common', average: 37, count: 2 },
      ],
      diedYoung: 1,
    });
  });
});

describe('common names', () => {
  it('counts the first given name and the surname, when more than one person has it', () => {
    expect(countGivenNames(tree, 'female')).toEqual([{ name: 'Anne', count: 2 }]);
    expect(countGivenNames(tree, 'male')).toEqual([]);
    expect(countSurnames(tree)).toEqual([
      { name: 'Holm', count: 4 },
      { name: 'Berg', count: 2 },
    ]);
  });
});

describe('findFamilyRecords', () => {
  it('finds the longest and the most, and passes over ages that cannot be right', () => {
    const records = findFamilyRecords(tree, now).map(
      ({ label, person: { givenName }, value }) => `${label}: ${givenName}, ${value}`,
    );
    expect(records).toEqual([
      'Longest life: Anne Marie, 80 years',
      'Longest marriage: Jens, 40 years with Anne Marie Holm',
      'Most children: Anne Marie, 2 children',
      'Youngest parent: Anne Marie, 22 years',
      'Oldest parent: Jens, 50 years',
    ]);
  });

  it('passes over a marriage that would have lasted longer than anyone stays married', () => {
    const couple = buildFamilyTree(
      parseRecords(
        [
          person('I1', 'Ellen /Holm/', 'F', 'AFT 1900', '', '1 FAMS @F1@\n'),
          person('I2', 'Otto /Holm/', 'M', 'AFT 1900', '', '1 FAMS @F1@\n'),
          '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I1@\n1 MARR\n2 DATE 1920\n',
        ].join(''),
      ),
    );
    expect(findFamilyRecords(couple, now)).toEqual([]);
  });
});
