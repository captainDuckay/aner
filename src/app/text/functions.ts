import { translate } from '../language/functions';

export const normaliseForSearch = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll('ø', 'o')
    .replaceAll('æ', 'ae')
    .replaceAll('ß', 'ss')
    .replaceAll('ł', 'l')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replaceAll('aa', 'a');

export const joinInWords = (parts: readonly string[]): string =>
  parts.length < 2
    ? (parts[0] ?? '')
    : translate('text.endOfList', { first: parts.slice(0, -1).join(', '), last: parts.at(-1) });

export const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
