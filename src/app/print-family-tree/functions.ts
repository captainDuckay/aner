export const countAncestors = (generations: number): number => 2 ** (generations + 1) - 2;
