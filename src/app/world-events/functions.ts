import { Language } from '../language/types';
import { Position } from '../family-tree/models';
import { otherWikipedias, southernJutland, worldEvents } from './constants';
import { WorldEvent } from './models';

const isAmong = (country: string | undefined, countries: string): boolean =>
  countries.split(' ').includes(country ?? '');

const concerns = ({ countries, exceptIn }: WorldEvent, country: string | undefined): boolean =>
  countries ? isAmong(country, countries) : !exceptIn || !isAmong(country, exceptIn);

const isWithin = (value: number, [least, most]: readonly [number, number]): boolean =>
  value >= least && value <= most;

export const isInSouthernJutland = ({ latitude, longitude }: Position): boolean =>
  isWithin(latitude, southernJutland.latitudes) && isWithin(longitude, southernJutland.longitudes);

export const eventsBetween = (
  from: number,
  to: number,
  country: string | undefined,
): readonly WorldEvent[] =>
  worldEvents
    .filter((event) => event.from <= to && (event.to ?? event.from) >= from)
    .filter((event) => concerns(event, country))
    .sort((first, second) => first.from - second.from);

export const describeYearsOf = ({ from, to }: WorldEvent): string =>
  to ? `${from}–${to}` : String(from);

export const linkToArticle = ({ item }: WorldEvent, language: Language): string => {
  const wikis = [...new Set([language, ...otherWikipedias])].map((code) => `${code}wiki`);
  return `https://www.wikidata.org/wiki/Special:GoToLinkedPage/${wikis.join(',')}/${item}`;
};
