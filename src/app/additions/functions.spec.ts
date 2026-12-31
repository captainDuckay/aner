import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { describeLongDay, isSince, limitAdditions, listAdditions } from './functions';

const list = (...lines: readonly string[]) => {
  const records = parseRecords(['0 HEAD', ...lines, '0 TRLR'].join('\n'));
  return listAdditions(records, buildFamilyTree(records));
};

const tell = (...lines: readonly string[]) =>
  list(...lines).map(({ date, additions }) => [
    date.text,
    ...additions.map(({ people, isNewPerson, added, corrected }) =>
      [
        people.map(({ name }) => name).join(' & '),
        isNewPerson && 'new',
        added && `+ ${added}`,
        corrected && `~ ${corrected}`,
      ]
        .filter(Boolean)
        .join(' '),
    ),
  ]);

const karen = ['0 @I1@ INDI', '1 NAME Karen'];
const peder = ['0 @I2@ INDI', '1 NAME Peder'];
const family = ['0 @F1@ FAM', '1 HUSB @I2@', '1 WIFE @I1@'];

describe('listAdditions', () => {
  it('tells what happened each day, the newest first', () => {
    expect(
      tell(
        ...karen,
        '2 _ANERCORRECTED 3 JUN 2026',
        '1 BIRT',
        '2 _ANERADDED 3 JUN 2026',
        '2 SOUR Church book',
        '3 _ANERADDED 2 JAN 2027',
        '2 SOUR Census',
        '3 _ANERADDED 2 JAN 2027',
        '1 OBJE',
        '2 FILE a.jpg',
        '2 _ANERADDED 3 JUN 2026',
      ),
    ).toEqual([
      ['2 Jan 2027', 'Karen + 2 sources'],
      ['3 Jun 2026', 'Karen + birth and 1 photo ~ name'],
    ]);
  });

  it('tells about a copy that was kept of a source', () => {
    expect(
      tell(
        ...karen,
        '1 BIRT',
        '2 SOUR Church book',
        '3 OBJE',
        '4 FILE page-7.pdf',
        '4 _ANERADDED 3 JUN 2026',
      ),
    ).toEqual([['3 Jun 2026', 'Karen + 1 file']]);
  });

  it('names both in a couple', () => {
    expect(tell(...karen, ...peder, ...family, '1 MARR', '2 _ANERADDED 3 JUN 2026')).toEqual([
      ['3 Jun 2026', 'Peder & Karen + marriage'],
    ]);
  });

  it('says once that someone is new, and first', () => {
    expect(
      tell(
        ...karen,
        '1 NOTE She wove',
        '2 _ANERADDED 3 JUN 2026',
        ...peder,
        '1 BIRT',
        '2 _ANERADDED 3 JUN 2026',
        '1 _ANERADDED 3 JUN 2026',
        ...family,
        '1 MARR',
        '2 _ANERADDED 3 JUN 2026',
      ),
    ).toEqual([['3 Jun 2026', 'Peder new', 'Karen + 1 note']]);
  });

  it('uses what other programs wrote until Aner kept track', () => {
    expect(
      tell(
        ...karen,
        '1 CHAN',
        '2 DATE 1 MAY 2019',
        '3 TIME 10:00',
        '0 @I3@ INDI',
        '1 NAME Ole',
        '1 _UPD 12 FEB 2023 14:30:11 GMT +0100',
        ...peder,
        '1 NOTE He sailed',
        '2 _ANERADDED 3 JUN 2026',
        '1 CHAN',
        '2 DATE 3 JUN 2026',
        '0 @I4@ INDI',
        '1 NAME Anna',
        '1 CHAN',
        '2 DATE 4 JUN 2026',
      ),
    ).toEqual([
      ['3 Jun 2026', 'Peder + 1 note'],
      ['12 Feb 2023', 'Ole'],
      ['1 May 2019', 'Karen'],
    ]);
  });

  it('passes over a date that is not one', () => {
    expect(tell(...karen, '1 _ANERADDED by Jonas')).toEqual([]);
  });
});

describe('limitAdditions', () => {
  it('shows a number of additions, whatever day they are from', () => {
    const days = list(
      ...karen,
      '1 _ANERADDED 3 JUN 2026',
      ...peder,
      '1 _ANERADDED 3 JUN 2026',
      '1 NOTE He sailed',
      '2 _ANERADDED 4 JUN 2026',
    );
    const count = (limit: number) =>
      limitAdditions(days, limit).map(({ additions }) => additions.length);
    expect(count(1)).toEqual([1]);
    expect(count(2)).toEqual([1, 1]);
    expect(count(9)).toEqual([1, 2]);
  });
});

describe('isSince', () => {
  it('counts the same day, because the hour is not known', () => {
    const [{ date }] = list(...karen, '1 _ANERADDED 3 JUN 2026');
    expect(isSince(date, new Date(2026, 5, 3, 18).getTime())).toBe(true);
    expect(isSince(date, new Date(2026, 5, 4).getTime())).toBe(false);
  });
});

describe('describeLongDay', () => {
  it.each([
    ['31 DEC 2026', '31 December 2026'],
    ['1 JAN 2027', '1 January 2027'],
  ])('writes the month of %s in full', (day, expected) => {
    const [{ date }] = list(...karen, `1 _ANERADDED ${day}`);
    expect(describeLongDay(date)).toBe(expected);
  });
});
