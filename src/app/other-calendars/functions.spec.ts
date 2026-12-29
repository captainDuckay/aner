import { describe, expect, it } from 'vite-plus/test';
import { hebrewMonths } from './constants';
import { readOtherDate } from './functions';

const dayOf = (value: string) => readOtherDate(value)?.first.toISOString().slice(0, 10);

describe('readOtherDate', () => {
  it.each([
    ['1 VEND 1', '1792-09-22'],
    ['2 PLUV 1', '1793-01-21'],
    ['9 THER 2', '1794-07-27'],
    ['6 COMP 3', '1795-09-22'],
    ['18 BRUM 8', '1799-11-09'],
    ['11 FRIM 14', '1805-12-02'],
  ])('knows the day of %s', (value, day) => {
    expect(dayOf(value)).toBe(day);
  });

  it.each(['31 VEND 1', '6 COMP 1', '1 VEND 15', '1 XYZ 4', 'the winter'])(
    'refuses %s',
    (value) => {
      expect(readOtherDate(value)).toBeUndefined();
    },
  );

  it('covers the whole month when the day is unknown', () => {
    const { label, first, last } = readOtherDate('PLUV 1') ?? {};
    expect(label).toBe('Pluviôse I');
    expect([first, last].map((date) => date?.toISOString().slice(0, 10))).toEqual([
      '1793-01-20',
      '1793-02-18',
    ]);
  });

  it('agrees with the Hebrew calendar of the browser', () => {
    const calendar = new Intl.DateTimeFormat('en-u-ca-hebrew', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const codes = new Map([...hebrewMonths].map(([code, name]) => [name, code]));
    codes.set('Adar I', 'ADR');
    for (let time = Date.UTC(1700, 0, 1); time < Date.UTC(2030, 0, 1); time += 17 * 86_400_000) {
      const parts = Object.fromEntries(
        calendar.formatToParts(time).map(({ type, value }) => [type, value]),
      );
      const value = `${parts['day']} ${codes.get(parts['month'])} ${parts['year']}`;
      expect(`${value}: ${dayOf(value)}`).toBe(
        `${value}: ${new Date(time).toISOString().slice(0, 10)}`,
      );
    }
  });
});
