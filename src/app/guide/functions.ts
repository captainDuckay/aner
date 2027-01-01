import { normaliseForSearch } from '../text/functions';
import { guidePath } from './constants';
import { Article, GuideSection, Neighbours } from './models';
import { sections } from './sections';
import { Tag } from './types';

export const articles: readonly Article[] = sections.flatMap((section) => section.articles);

export const findSection = (article: Article): GuideSection | undefined =>
  sections.find((section) => section.articles.includes(article));

export const findNeighbours = (article: Article): Neighbours => {
  const index = articles.indexOf(article);
  return { previous: articles[index - 1], next: articles[index + 1] };
};

export const listTagged = (tag: Tag): readonly Article[] =>
  articles.filter(({ tags }) => tags.includes(tag));

export const pathOfTag = (tag: Tag): string => `${guidePath}/${tag}`;

export const toAnchor = (heading: string): string =>
  normaliseForSearch(heading)
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-|-$/g, '');
