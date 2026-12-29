import { readDay } from '../dates/functions';
import { FamilyTree, LifeEvent } from '../family-tree/models';
import { translate } from '../language/functions';
import { findLivingIds } from '../living/functions';
import { longestLineBytes } from './constants';
import { YearlyDay } from './models';

const describeDay = (event: LifeEvent | undefined, title: string): readonly YearlyDay[] => {
  const day = event?.date && readDay(event.date);
  const year = event?.date?.year;
  return event && day && year !== undefined ? [{ id: event.key, title, year, day }] : [];
};

export const findYearlyDays = (tree: FamilyTree, now: Date): readonly YearlyDay[] => {
  const living = findLivingIds(tree, now.getFullYear());
  const birthdays = [...tree.people.values()].flatMap(({ id, name, birth }) =>
    living.has(id)
      ? describeDay(
          birth,
          translate('familyCalendar.birthday', { person: name, year: birth?.date?.year }),
        )
      : [],
  );
  const weddings = [...tree.families.values()].flatMap(({ fatherId, motherId, events }) => {
    const [person, partner] = [fatherId, motherId].map((id) => tree.people.get(id ?? ''));
    const areBothHere = [person, partner].every((one) => one && living.has(one.id));
    if (!areBothHere || events.some(({ tag }) => tag === 'DIV')) return [];
    const wedding = events.find(({ tag }) => tag === 'MARR');
    const year = wedding?.date?.year;
    return describeDay(
      wedding,
      translate('familyCalendar.weddingDay', {
        person: person?.name,
        partner: partner?.name,
        year,
      }),
    );
  });
  return [...birthdays, ...weddings];
};

const escapeText = (text: string): string =>
  text.replace(/[\\;,]/g, (character) => `\\${character}`).replace(/\s*\n\s*/g, ' ');

const foldLine = (line: string): string => {
  const encoder = new TextEncoder();
  let [folded, bytes] = ['', 0];
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > longestLineBytes) [folded, bytes] = [`${folded}\r\n `, 1];
    folded += character;
    bytes += size;
  }
  return folded;
};

const pad = (value: number, length = 2): string => `${value}`.padStart(length, '0');

const describeRule = ({ month, day }: YearlyDay['day']): string =>
  month === 1 && day === 29 ? 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'FREQ=YEARLY';

export const writeCalendar = (days: readonly YearlyDay[], now: Date): string => {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Aner//aner.app//EN',
    ...days.flatMap(({ id, title, year, day }) => [
      'BEGIN:VEVENT',
      `UID:${id}-${year}@aner.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${pad(year, 4)}${pad(day.month + 1)}${pad(day.day)}`,
      `RRULE:${describeRule(day)}`,
      `SUMMARY:${escapeText(title)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
    '',
  ]
    .map(foldLine)
    .join('\r\n');
};
