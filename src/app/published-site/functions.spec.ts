import { describe, expect, it } from 'vite-plus/test';
import { finishLook, isUnseen, readLook, startLook } from './functions';

const [first, second] = [1000, 2000];

describe('what a visitor has seen', () => {
  it('has nothing new on the first visit', () => {
    expect(isUnseen(startLook(undefined, first), first)).toBe(false);
  });

  it('has news when the site was published again, until the visitor has looked', () => {
    const look = startLook({ seenAt: first }, second);
    expect(isUnseen(look, second)).toBe(true);
    const seen = finishLook(look, second);
    expect(isUnseen(seen, second)).toBe(false);
    expect(seen.seenBefore).toBe(first);
  });

  it('still knows what was new when the same version is opened again', () => {
    const seen = finishLook({ seenAt: first }, second);
    expect(finishLook(seen, second)).toEqual(seen);
  });

  it.each([null, '', 'yes', '{}', 'null'])('starts over from %s', (text) => {
    expect(readLook(text)).toBeUndefined();
  });
});
