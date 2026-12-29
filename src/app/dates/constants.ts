import { TranslationKey } from '../language/types';

export const monthCodes: readonly string[] = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

export const monthLabels: readonly TranslationKey[] = [
  'dates.jan',
  'dates.feb',
  'dates.mar',
  'dates.apr',
  'dates.may',
  'dates.jun',
  'dates.jul',
  'dates.aug',
  'dates.sep',
  'dates.oct',
  'dates.nov',
  'dates.dec',
];

export const monthNames: readonly (readonly string[])[] = [
  ['january', 'januar', 'januari', 'janvier'],
  ['february', 'februar', 'februari', 'fevrier'],
  ['march', 'marts', 'marz', 'mrz', 'mars', 'mart'],
  ['april', 'avril'],
  ['may', 'maj', 'mai', 'mei'],
  ['june', 'juni', 'juin'],
  ['july', 'juli', 'juillet'],
  ['august', 'augusti', 'augustus', 'aout'],
  ['september', 'septembre'],
  ['october', 'oktober', 'octobre'],
  ['november', 'novembre'],
  ['december', 'dezember', 'desember', 'decembre'],
];

export const qualifierWords: Readonly<Record<string, readonly string[]>> = {
  ABT: ['about', 'abt', 'around', 'c', 'ca', 'circa', 'cirka', 'omkring', 'um', 'est', 'cal'],
  BEF: ['before', 'bef', 'for', 'inden', 'vor', 'innan'],
  AFT: ['after', 'aft', 'efter', 'nach', 'etter'],
};

export const yearsAroundAbout = 5;
