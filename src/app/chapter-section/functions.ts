import { FamilyTree, Person } from '../family-tree/models';
import { currentLanguage, translate } from '../language/functions';
import { Chapter } from '../life-chapters/models';
import { LifeMoment } from '../life-story/models';
import { placeKey } from '../text/functions';
import { TimeEntryFacts } from '../time-entry/models';
import { describeYearsOf, linkToArticle } from '../world-events/functions';
import { WorldEvent } from '../world-events/models';
import { EventTexts } from '../world-events/types';

const sortValueOf = ({ event, relative }: LifeMoment, person: Person): number =>
  event.date?.sortValue ?? (!relative && event === person.birth ? -Infinity : Infinity);

const describeMoment = (
  tree: FamilyTree,
  person: Person,
  { place }: Chapter,
  moment: LifeMoment,
): TimeEntryFacts => {
  const { event, relative } = moment;
  const [smallestPlace] = event.place.split(',');
  const isElsewhere = !relative && placeKey(smallestPlace) !== placeKey(place?.name ?? '');
  return {
    key: moment.key,
    kind: relative ? 'family' : 'own',
    sortValue: sortValueOf(moment, person),
    when: event.date?.text ?? '',
    title: relative ? `${moment.title},` : moment.title,
    detail: relative
      ? ''
      : [event.detail, isElsewhere ? event.place : ''].filter(Boolean).join(' · '),
    age: moment.age,
    person: relative ?? tree.people.get(event.partnerId ?? ''),
    url: undefined,
  };
};

const describeEvent = (person: Person, event: WorldEvent, texts: EventTexts): TimeEntryFacts => {
  const born = person.birth?.date;
  const age = born?.year === undefined ? 0 : event.from - born.year;
  return {
    key: event.id,
    kind: 'world',
    sortValue: Math.max(event.from, born?.sortValue ?? -Infinity),
    when: describeYearsOf(event),
    title: texts[event.id],
    detail: '',
    age: age > 0 ? translate('lifeStory.about', { years: age }) : '',
    person: undefined,
    url: linkToArticle(event, currentLanguage()),
  };
};

export const listEntries = (
  tree: FamilyTree,
  person: Person,
  chapter: Chapter,
  texts: EventTexts | undefined,
): readonly TimeEntryFacts[] =>
  [
    ...chapter.moments.map((moment) => describeMoment(tree, person, chapter, moment)),
    ...(texts ? chapter.events.map((event) => describeEvent(person, event, texts)) : []),
  ].sort((first, second) => first.sortValue - second.sortValue || 0);
