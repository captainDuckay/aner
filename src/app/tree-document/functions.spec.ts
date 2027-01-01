import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { timeAfter } from './functions';

describe('timeAfter', () => {
  afterEach(() => void vi.useRealTimers());

  it('is now, or later than everything that seems to have happened after now', () => {
    vi.useFakeTimers({ now: 1000 });
    expect(timeAfter()).toBe(1000);
    expect(timeAfter(400, undefined)).toBe(1000);
    expect(timeAfter(1000)).toBe(1001);
    expect(timeAfter(5000, 7000)).toBe(7001);
  });
});
