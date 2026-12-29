import { readDay } from '../dates/functions';
import { FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { translate } from '../language/functions';
import { findLivingIds } from '../living/functions';
import {
  daysAhead,
  mostAnniversaries,
  roundYearsForAncestors,
  roundYearsForOthers,
} from './constants';
import { Anniversary } from './models';

const startOfDay = (now: Date): Date => new Date(now.getFullYear(), now.getMonth(), now.getDate());

const findNextDate = (event: LifeEvent | undefined, today: Date): Date | undefined => {
  const day = event?.date && readDay(event.date);
  if (!day) return undefined;
  const inYear = (year: number) => new Date(year, day.month, day.day);
  const thisYear = inYear(today.getFullYear());
  return thisYear < today ? inYear(today.getFullYear() + 1) : thisYear;
};

const isSoon = (date: Date, today: Date): boolean =>
  date <= new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysAhead);

export const findAnniversaries = (
  tree: FamilyTree,
  ancestorIds: ReadonlySet<string>,
  now: Date,
): readonly Anniversary[] => {
  const today = startOfDay(now);
  const living = findLivingIds(tree, now.getFullYear());

  const isWorthMentioning = (person: Person, years: number, isLiving: boolean): boolean => {
    if (years < 1) return false;
    if (isLiving) return true;
    return (
      years % (ancestorIds.has(person.id) ? roundYearsForAncestors : roundYearsForOthers) === 0
    );
  };

  const describe = (
    person: Person,
    event: LifeEvent | undefined,
    isLiving: boolean,
    tell: (years: number) => string,
  ): readonly Anniversary[] => {
    const date = findNextDate(event, today);
    const year = event?.date?.year;
    if (!event || !date || year === undefined || !isSoon(date, today)) return [];
    const years = date.getFullYear() - year;
    return isWorthMentioning(person, years, isLiving)
      ? [{ key: event.key, person, text: tell(years), date }]
      : [];
  };

  const ofPerson = (person: Person): readonly Anniversary[] => {
    const isLiving = living.has(person.id);
    return [
      ...describe(person, person.birth, isLiving, (years) =>
        isLiving
          ? translate('anniversaries.turns', { age: years })
          : translate('anniversaries.wasBorn', { years }),
      ),
      ...describe(person, person.death, false, (years) =>
        translate('anniversaries.died', { years }),
      ),
    ];
  };

  const weddings = [...tree.families.values()].flatMap(({ fatherId, motherId, events }) => {
    const [person, partner] = [fatherId, motherId].map((id) => tree.people.get(id ?? ''));
    const wedding = events.find(({ tag }) => tag === 'MARR');
    if (!person || !partner || events.some(({ tag }) => tag === 'DIV')) return [];
    const areLiving = living.has(person.id) && living.has(partner.id);
    return describe(person, wedding, areLiving, (years) =>
      translate('anniversaries.wereMarried', { partner: partner.name, years }),
    );
  });

  return [...[...tree.people.values()].flatMap(ofPerson), ...weddings]
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, mostAnniversaries);
};
