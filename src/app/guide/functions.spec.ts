import { describe, expect, it } from 'vite-plus/test';
import { allTags } from './constants';
import { articles, findNeighbours, findSection, listTagged, toAnchor } from './functions';

const pathsAround = (path: string) => {
  const article = articles.find((each) => each.path === path)!;
  const { previous, next } = findNeighbours(article);
  return [previous?.path, next?.path];
};

describe('the guide', () => {
  it('has one address for each article', () => {
    expect(new Set(articles.map(({ path }) => path)).size).toBe(articles.length);
  });

  it('gives every article a tag', () => {
    expect(articles.filter(({ tags }) => tags.length === 0)).toEqual([]);
  });

  it('has no tag that leads to a single article', () => {
    expect(allTags.filter((tag) => listTagged(tag).length < 2)).toEqual([]);
  });

  it('knows which section an article is in', () => {
    const [first] = listTagged('pdf');
    expect(findSection(first)?.anchor).toBe('sources-and-proof');
  });

  it('goes on from one section to the next', () => {
    expect(pathsAround('how-to-start-a-family-tree')).toEqual([undefined, 'gedcom-viewer']);
    expect(pathsAround('what-was-it-like-back-then')).toEqual([
      'move-your-tree',
      'keep-a-source-copy',
    ]);
    expect(pathsAround('myheritage-alternative')).toEqual(['why-i-made-aner', 'smaller-backups']);
    expect(pathsAround('smaller-backups')).toEqual(['myheritage-alternative', undefined]);
  });
});

it('makes an address of a heading in any language', () => {
  expect(toAnchor('1. Write down what you know')).toBe('1-write-down-what-you-know');
  expect(toAnchor('Hvad er I for hinanden?')).toBe('hvad-er-i-for-hinanden');
  expect(toAnchor('Følg sporet, også i Ærø')).toBe('folg-sporet-ogsa-i-aero');
});
