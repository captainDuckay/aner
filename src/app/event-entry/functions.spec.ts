import { describe, expect, it } from 'vite-plus/test';
import { describeRecordedAge } from './functions';

describe('describeRecordedAge', () => {
  it.each([
    ['22y', '22'],
    ['22', '22'],
    ['8d', '8 days'],
    ['1y 3m', '1 year and 3 months'],
    ['2m 1w 4d', '2 months, 1 week and 4 days'],
    ['< 8y', 'under 8'],
    ['>80y', 'over 80'],
    ['About 45', 'about 45'],
    ['STILLBORN', 'stillborn'],
    ['in her prime', 'in her prime'],
    ['0', ''],
    ['', ''],
  ])('turns %s into %s', (recorded, expected) => {
    expect(describeRecordedAge(recorded)).toBe(expected);
  });
});
