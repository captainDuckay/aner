import { describe, expect, it } from 'vite-plus/test';
import danish from '../../translations/history/da.json';
import english from '../../translations/history/en.json';
import { worldEvents } from './constants';
import { describeYearsOf, eventsBetween, linkToArticle } from './functions';

const idsBetween = (from: number, to: number, country?: string): readonly string[] =>
  eventsBetween(from, to, country).map(({ id }) => id);

describe('the world events', () => {
  it('are told in every language', () => {
    const ids = worldEvents.map(({ id }) => id).sort();
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(english).sort()).toEqual(ids);
    expect(Object.keys(danish).sort()).toEqual(ids);
  });

  it('have an article each, and years that make sense', () => {
    for (const { id, item, from, to = from } of worldEvents) {
      expect(item, id).toMatch(/^Q\d+$/);
      expect(to, id).toBeGreaterThanOrEqual(from);
    }
  });
});

describe('eventsBetween', () => {
  it('tells what mattered in the country', () => {
    expect(idsBetween(1914, 1916, 'NO')).toEqual(['noNeutral']);
    expect(idsBetween(1914, 1916, 'FR')).toEqual(['warOne']);
    expect(idsBetween(1845, 1846, 'IE')).toEqual(['ieFamine']);
    expect(idsBetween(1929, 1929)).toEqual(['crash']);
  });

  it('remembers that Southern Jutland was German from 1864 to 1920', () => {
    const ids = idsBetween(1864, 1920, 'SJ');
    expect(ids).toEqual(expect.arrayContaining(['dkWarTwo', 'deEmpire', 'dkReunion']));
    expect(ids).not.toContain('dkKrone');
    expect(ids).not.toContain('warOne');
  });
});

describe('describeYearsOf', () => {
  it('writes a year or a span', () => {
    expect(describeYearsOf({ id: 'moon', item: 'Q1', from: 1969 })).toBe('1969');
    expect(describeYearsOf({ id: 'warOne', item: 'Q1', from: 1914, to: 1918 })).toBe('1914–1918');
  });
});

describe('linkToArticle', () => {
  it('asks for the language of the reader first', () => {
    expect(linkToArticle({ id: 'moon', item: 'Q43653', from: 1969 }, 'da')).toBe(
      'https://www.wikidata.org/wiki/Special:GoToLinkedPage/dawiki,enwiki,nowiki,svwiki,nlwiki/Q43653',
    );
  });
});
