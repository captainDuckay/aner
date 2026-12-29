import { nudgePx } from './constants';
import { Reading, Stretch } from './models';

const roundingPx = 1;

export const measureStretches = (
  chapters: readonly { readonly top: number; readonly height: number }[],
  viewHeight: number,
): readonly Stretch[] =>
  chapters.map(({ top, height }, index) => {
    const from = index === 0 ? 0 : top;
    const isLast = index === chapters.length - 1;
    return { from, to: isLast ? Infinity : Math.max(from, top + height - viewHeight) };
  });

export const followReading = (
  { settled }: Reading,
  stretches: readonly Stretch[],
  position: number,
): Reading => {
  const upper = Math.max(
    0,
    stretches.findLastIndex(({ from }) => from <= position + roundingPx),
  );
  const lower = upper + 1;
  if (lower >= stretches.length || position <= stretches[upper].to + roundingPx) {
    return { settled: upper, current: upper };
  }
  const end = stretches[upper].to;
  const start = stretches[lower].from;
  const nudge = Math.min(nudgePx, (start - end) / 2);
  return settled <= upper
    ? { settled: upper, current: position - end >= nudge ? lower : upper }
    : { settled: lower, current: start - position >= nudge ? upper : lower };
};

export const findRest = (
  { settled, current }: Reading,
  stretches: readonly Stretch[],
): number | undefined => {
  if (settled === current) return undefined;
  return current > settled ? stretches[current].from : stretches[current].to;
};
