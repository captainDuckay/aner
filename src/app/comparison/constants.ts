import { birthTags, deathTags } from '../family-tree/constants';

export const onceTags: readonly string[] = [
  ...birthTags,
  ...deathTags,
  'BARM',
  'CONF',
  'DIV',
  'ENGA',
  'MARB',
  'MARL',
  'MARR',
];
