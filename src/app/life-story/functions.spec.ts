import { afterEach, describe, expect, it } from 'vite-plus/test';
import danish from '../../translations/da.json';
import english from '../../translations/en.json';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { showTranslations } from '../language/functions';
import { listMoments, tellLife } from './functions';

const records = parseRecords(
  [
    '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 SEX F\n1 BIRT\n2 DATE 12 MAR 1845\n2 PLAC Ribe, Denmark\n1 DEAT\n2 DATE 1 MAR 1912\n1 FAMC @F1@\n1 FAMS @F2@',
    '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 SEX M\n1 DEAT\n2 DATE 1850\n1 FAMS @F1@',
    '0 @I3@ INDI\n1 NAME Bo /Holm/\n1 SEX M\n1 BIRT\n2 DATE 1841\n1 FAMC @F1@',
    '0 @I4@ INDI\n1 NAME Carl /Lund/\n1 SEX M\n1 FAMS @F2@',
    '0 @I5@ INDI\n1 NAME Eva /Lund/\n1 SEX F\n1 BIRT\n2 DATE 1872\n1 FAMC @F2@',
    '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I3@\n1 CHIL @I1@',
    '0 @F2@ FAM\n1 HUSB @I4@\n1 WIFE @I1@\n1 CHIL @I5@\n1 MARR\n2 DATE 1870',
  ].join('\n'),
);
const tree = buildFamilyTree(records);

const personAt = (id: string) => {
  const person = tree.people.get(id);
  if (!person) throw new Error(`No person ${id}`);
  return person;
};

describe('tellLife', () => {
  it('turns the facts into a short text', () => {
    expect(tellLife(tree, personAt('I1'))).toBe(
      'Anna was born on 12 Mar 1845 in Ribe, the child of Hans Holm. ' +
        'She was the second of two known children. ' +
        'She married Carl Lund in 1870, aged about 25. They had a daughter called Eva. ' +
        'She died on 1 Mar 1912, at the age of 66.',
    );
  });

  it('says nothing about what is not known', () => {
    expect(tellLife(tree, personAt('I2'))).toBe('Hans had two children. He died in 1850.');
  });

  it.each([
    ['Smith', 'Bo is recorded as smith.'],
    ['Smith in Ribe', 'Bo is recorded as smith in Ribe.'],
    ['DSB guard', 'Bo is recorded as DSB guard.'],
  ])('fits a trade into the sentence: %s', (trade, story) => {
    const [bo] = buildFamilyTree(
      parseRecords(`0 @I1@ INDI\n1 NAME Bo /Holm/\n1 SEX M\n1 OCCU ${trade}`),
    ).people.values();
    expect(tellLife(tree, bo)).toBe(story);
  });

  it('uses the surname of someone whose first name is not known', () => {
    const [holm] = buildFamilyTree(
      parseRecords('0 @I1@ INDI\n1 NAME /Holm/\n1 BIRT\n2 DATE 1845'),
    ).people.values();
    expect(tellLife(tree, holm)).toBe('Holm was born in 1845.');
  });

  it.each([
    ['1 BIRT', 'Bo is the child of Hans Holm.'],
    ['1 BIRT\n1 DEAT Y', 'Bo was the child of Hans Holm.'],
  ])('names the parents when nothing is known about the birth: %j', (lines, story) => {
    const undated = buildFamilyTree(
      parseRecords(
        `0 @I1@ INDI\n1 NAME Bo /Holm/\n${lines}\n0 @I2@ INDI\n1 NAME Hans /Holm/\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@`,
      ),
    );
    const bo = undated.people.get('I1');
    expect(bo && tellLife(undated, bo)).toContain(story);
  });
});

describe('someone who was adopted, and a stepmother', () => {
  const family = buildFamilyTree(
    parseRecords(
      [
        '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 SEX F\n1 BIRT\n2 DATE 1845\n1 FAMC @F1@\n2 PEDI adopted\n1 FAMC @F2@\n1 FAMS @F3@\n1 ASSO @I3@\n2 RELA Friend\n1 ASSO @I2@\n2 RELA Godfather\n1 ASSO @I4@\n2 RELA Godfather',
        '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 SEX M\n1 DEAT\n2 DATE 1850',
        '0 @I3@ INDI\n1 NAME Inger /Lund/\n1 SEX F',
        '0 @I4@ INDI\n1 NAME Carl /Dam/\n1 SEX M',
        '0 @I5@ INDI\n1 NAME Eva /Dam/\n1 SEX F\n1 BIRT\n2 DATE 1860',
        '0 @I6@ INDI\n1 NAME Bo /Dam/\n1 SEX M\n1 BIRT\n2 DATE 1872',
        '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
        '0 @F2@ FAM\n1 WIFE @I3@\n1 CHIL @I1@',
        '0 @F3@ FAM\n1 HUSB @I4@\n1 WIFE @I1@\n1 CHIL @I5@\n2 _MREL Step\n1 CHIL @I6@',
      ].join('\n'),
    ),
  );
  const [anna] = family.people.values();

  it('tells who gave birth and who adopted, and counts only their own children', () => {
    expect(tellLife(family, anna)).toBe(
      'Anna was born in 1845, the child of Inger Lund. Anna was adopted by Hans Holm. ' +
        'The godparents were Hans Holm and Carl Dam. She had a son called Bo with Carl Dam.',
    );
  });

  it('was not there when the stepchild was born', () => {
    expect(listMoments(family, anna).map(({ title }) => title)).toEqual([
      'Birth',
      'Adoptive father died',
      'Son born',
    ]);
  });
});

describe('someone whose parents are uncertain', () => {
  const tellAnna = (life: string): string => {
    const tree = buildFamilyTree(
      parseRecords(
        `0 @I1@ INDI\n1 NAME Anna /Holm/\n${life}\n1 FAMC @F1@\n2 STAT challenged\n0 @I2@ INDI\n1 NAME Hans /Holm/\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@`,
      ),
    );
    const [anna] = tree.people.values();
    return tellLife(tree, anna);
  };

  it('is not told as a fact about the parents either', () => {
    const tree = buildFamilyTree(
      parseRecords(
        '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 FAMC @F1@\n2 STAT challenged\n0 @I2@ INDI\n1 NAME Hans /Holm/\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@',
      ),
    );
    expect(tellLife(tree, tree.people.get('I2')!)).toBe('');
  });

  it('is not told as a fact', () => {
    expect(tellAnna('1 BIRT\n2 DATE 1845')).toBe(
      'Anna was born in 1845. It is uncertain whether Anna was a child of Hans Holm.',
    );
    expect(tellAnna('1 OCCU Teacher')).toContain(
      'It is uncertain whether Anna is a child of Hans Holm.',
    );
  });
});

describe('the age of small children', () => {
  const tellDeathOf = (born: string, died: string, language: 'en' | 'da' = 'en'): string => {
    showTranslations(language, language === 'da' ? danish : english);
    const small = buildFamilyTree(
      parseRecords(
        `0 @I1@ INDI\n1 NAME Bo /Holm/\n1 SEX M\n1 BIRT\n2 DATE ${born}\n1 DEAT\n2 DATE ${died}`,
      ),
    );
    const child = small.people.get('I1');
    return (child ? tellLife(small, child) : '').split('. ').at(-1) ?? '';
  };
  afterEach(() => showTranslations('en', english));

  it.each([
    ['7 MAR 1928', '7 MAR 1928', 'He died on 7 Mar 1928, less than a day old.'],
    ['28 FEB 1928', '1 MAR 1928', 'He died on 1 Mar 1928, 2 days old.'],
    ['20 DEC 1928', '21 JAN 1929', 'He died on 21 Jan 1929, 1 month old.'],
    ['7 MAR 1928', '6 MAR 1929', 'He died on 6 Mar 1929, 11 months old.'],
    ['7 MAR 1928', '7 MAR 1929', 'He died on 7 Mar 1929, at the age of 1.'],
    ['1928', '1928', 'He died in 1928, less than a year old.'],
  ])('is told in months or days: %s to %s', (born, died, expected) => {
    expect(tellDeathOf(born, died)).toBe(expected);
  });

  it('is told in Danish too', () => {
    expect(tellDeathOf('7 MAR 1928', '20 MAR 1928', 'da')).toContain(', 13 dage gammel.');
    expect(tellDeathOf('7 MAR 1928', '7 MAR 1928', 'da')).toContain(', under et døgn gammel.');
  });
});

describe('tellLife in Danish', () => {
  afterEach(() => showTranslations('en', english));

  it('tells the same life in Danish', () => {
    showTranslations('da', danish);
    const danishTree = buildFamilyTree(records);
    const anna = danishTree.people.get('I1');
    expect(anna && tellLife(danishTree, anna)).toBe(
      'Anna blev født den 12. marts 1845 i Ribe som barn af Hans Holm. ' +
        'Hun var det andet af to kendte børn. ' +
        'Hun blev gift med Carl Lund i 1870, omkring 25 år gammel. De fik datteren Eva. ' +
        'Hun døde den 1. marts 1912, 66 år gammel.',
    );
  });
});

describe('listMoments', () => {
  it('weaves family events into the life, with the age at each', () => {
    expect(listMoments(tree, personAt('I1')).map(({ title, age }) => [title, age])).toEqual([
      ['Birth', ''],
      ['Father died', 'about 5'],
      ['Marriage', 'about 25'],
      ['Daughter born', 'about 27'],
      ['Death', '66'],
    ]);
  });

  it('tells of a baptism when the birth of a relative is not recorded', () => {
    const family = buildFamilyTree(
      parseRecords(
        [
          '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 SEX F\n1 BIRT\n2 DATE 1845\n1 FAMC @F1@\n1 FAMS @F2@',
          '0 @I2@ INDI\n1 NAME Bo /Holm/\n1 SEX M\n1 BAPM\n2 DATE 1848\n1 FAMC @F1@',
          '0 @I3@ INDI\n1 NAME Eva /Lund/\n1 SEX F\n1 CHR\n2 DATE 1872\n1 FAMC @F2@',
          '0 @F1@ FAM\n1 CHIL @I1@\n1 CHIL @I2@',
          '0 @F2@ FAM\n1 WIFE @I1@\n1 CHIL @I3@',
        ].join('\n'),
      ),
    );
    const [anna] = family.people.values();
    expect(listMoments(family, anna).map(({ title }) => title)).toEqual([
      'Birth',
      'Brother baptised',
      'Daughter baptised',
    ]);
  });

  it('tells of a burial or a cremation when the death of a relative is not recorded', () => {
    const family = buildFamilyTree(
      parseRecords(
        [
          '0 @I1@ INDI\n1 NAME Anna /Holm/\n1 SEX F\n1 BIRT\n2 DATE 1845\n1 FAMC @F1@\n1 FAMS @F2@',
          '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 SEX M\n1 BURI\n2 DATE 1850\n1 FAMS @F1@',
          '0 @I3@ INDI\n1 NAME Bo /Holm/\n1 SEX M\n1 CREM\n2 DATE 1890\n1 FAMC @F1@',
          '0 @I4@ INDI\n1 NAME Carl /Lund/\n1 SEX M\n1 BURI\n2 DATE 1895\n1 FAMS @F2@',
          '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@\n1 CHIL @I3@',
          '0 @F2@ FAM\n1 HUSB @I4@\n1 WIFE @I1@',
        ].join('\n'),
      ),
    );
    const [anna] = family.people.values();
    expect(listMoments(family, anna).map(({ title }) => title)).toEqual([
      'Birth',
      'Father buried',
      'Brother cremated',
      'Partner buried',
    ]);
  });
});
