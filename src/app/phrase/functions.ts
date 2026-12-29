import { PhrasePart } from './models';

export const splitPhrase = (phrase: string): readonly PhrasePart[] =>
  [...phrase.matchAll(/<(\w+)>(.*?)<\/\1>|[^<]+/gs)].map(([whole, mark, text]) => ({
    text: mark ? text : whole,
    mark: mark ?? '',
  }));
