import { GedcomRecords } from '../gedcom/types';
import { History } from './models';

const longestHistory = 200;

export const startHistory = (present: GedcomRecords): History => ({
  past: [],
  present,
  future: [],
});

export const advance = ({ past, present }: History, next: GedcomRecords): History => ({
  past: [...past, present].slice(-longestHistory),
  present: next,
  future: [],
});

export const stepBack = (history: History): History => {
  const previous = history.past.at(-1);
  return previous
    ? {
        past: history.past.slice(0, -1),
        present: previous,
        future: [history.present, ...history.future],
      }
    : history;
};

export const stepForward = (history: History): History => {
  const [next, ...future] = history.future;
  return next ? { past: [...history.past, history.present], present: next, future } : history;
};

// A tree can come from a device whose clock is ahead. What happens here is still later than that.
export const timeAfter = (...earlier: readonly (number | undefined)[]): number =>
  Math.max(Date.now(), ...earlier.map((time = 0) => time + 1));
