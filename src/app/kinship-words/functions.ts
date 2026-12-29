import { Sex } from '../family-tree/types';

export const bySex = (sex: Sex, male: string, female: string, unknown: string): string =>
  ({ male, female, unknown })[sex];
