import { describe, expect, it } from 'vite-plus/test';
import { findRest, followReading, measureStretches } from './functions';
import { Reading } from './models';

const long = { top: 250, height: 1200 };
const short = { top: 1450, height: 400 };
const last = { top: 1850, height: 900 };
const stretches = measureStretches([long, short, last], 600);

const scrollThrough = (positions: readonly number[]): Reading =>
  positions.reduce<Reading>((reading, position) => followReading(reading, stretches, position), {
    settled: 0,
    current: 0,
  });

describe('reading one chapter at a time', () => {
  it('lets a long chapter be read freely, with what stands before and after them all', () => {
    expect(stretches).toEqual([
      { from: 0, to: 850 },
      { from: 1450, to: 1450 },
      { from: 1850, to: Infinity },
    ]);
  });

  it('stays in a chapter until the reader is a bit over its edge', () => {
    expect(scrollThrough([400, 850, 900])).toEqual({ settled: 0, current: 0 });
    expect(scrollThrough([400, 850, 940])).toEqual({ settled: 0, current: 1 });
  });

  it('goes back up just as easily', () => {
    expect(scrollThrough([1450, 1400])).toEqual({ settled: 1, current: 1 });
    expect(scrollThrough([1450, 1360])).toEqual({ settled: 1, current: 0 });
  });

  it('lets the reader change their mind on the way', () => {
    expect(scrollThrough([850, 1000, 880])).toEqual({ settled: 0, current: 0 });
  });

  it('finds the way after a jump past several chapters', () => {
    expect(scrollThrough([0, 1700])).toEqual({ settled: 1, current: 2 });
    expect(scrollThrough([2400, 1000])).toEqual({ settled: 1, current: 0 });
  });

  it('comes to rest at the start of the next chapter, and at the end of the one before', () => {
    expect(findRest({ settled: 0, current: 1 }, stretches)).toBe(1450);
    expect(findRest({ settled: 1, current: 0 }, stretches)).toBe(850);
    expect(findRest({ settled: 1, current: 1 }, stretches)).toBeUndefined();
  });

  it('has nothing to follow when there are no chapters', () => {
    expect(followReading({ settled: 0, current: 0 }, [], 300)).toEqual({ settled: 0, current: 0 });
  });
});
