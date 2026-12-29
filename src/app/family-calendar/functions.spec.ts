import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { findYearlyDays, writeCalendar } from './functions';

const now = new Date(Date.UTC(2026, 11, 29, 5));
const tree = buildFamilyTree(
  parseRecords(`0 HEAD
0 @I1@ INDI
1 NAME Jonas /Linden/
1 BIRT
2 DATE 29 FEB 1960
1 FAMS @F1@
0 @I2@ INDI
1 NAME Moira, the younger /Keane/
1 BIRT
2 DATE MAR 1964
1 FAMS @F1@
0 @I3@ INDI
1 NAME Peder /Linden/
1 BIRT
2 DATE 31 DEC 1940
1 DEAT
2 DATE 2 JAN 2001
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 MARR
2 DATE 28 DEC 1986
0 TRLR`),
);

describe('the family calendar', () => {
  const days = findYearlyDays(tree, new Set(['I1', 'I2']));
  const lines = writeCalendar(days, now).replaceAll('\r\n ', '').split('\r\n');

  it('has the exact days of the living, and nobody else', () => {
    expect(days.map(({ title }) => title)).toEqual([
      'Birthday: Jonas Linden (born 1960)',
      'Wedding day: Jonas Linden and Moira, the younger Keane (married 1986)',
    ]);
  });

  it('repeats every year, also for somebody born on 29 February', () => {
    expect(lines).toContain('DTSTART;VALUE=DATE:19600229');
    expect(lines).toContain('RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1');
    expect(lines).toContain('DTSTART;VALUE=DATE:19861228');
    expect(lines).toContain('RRULE:FREQ=YEARLY');
  });

  it('writes text the way calendars expect it', () => {
    const text = writeCalendar([{ ...days[1], title: `Åse, ${'ø'.repeat(60)}` }], now);
    expect(text).toContain('SUMMARY:Åse\\, ø');
    const sizes = text.split('\r\n').map((line) => new TextEncoder().encode(line).length);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(75);
  });
});
