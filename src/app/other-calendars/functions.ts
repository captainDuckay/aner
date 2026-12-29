import { hebrewMonths, republicanMonths, republicanYears } from './constants';
import { OtherDate } from './models';

const dayMs = 86_400_000;
const isLongRepublicanYear = (year: number): boolean => year % 4 === 3;
const hebrewEpoch = Date.UTC(-3760, 8, 7) / dayMs;
const partsPerDay = 25_920;

const placeInTime = (
  [day, month, year]: readonly [number, string, string],
  firstDayOfMonth: number,
  daysInMonth: number,
): OtherDate | undefined => {
  if (day > daysInMonth) return undefined;
  const at = (offset: number) => new Date((firstDayOfMonth + offset) * dayMs);
  return {
    label: `${day || ''} ${month} ${year}`.trim(),
    hasDay: day > 0,
    first: at(day ? day - 1 : 0),
    last: at((day || daysInMonth) - 1),
  };
};

const readRepublicanDate = (day: number, code: string, year: number): OtherDate | undefined => {
  const month = [...republicanMonths.keys()].indexOf(code);
  const yearName = republicanYears[year - 1];
  if (month < 0 || !yearName) return undefined;
  const longYearsBefore = Math.floor(year / 4);
  const newYear = Date.UTC(1792, 8, 22) / dayMs + 365 * (year - 1) + longYearsBefore;
  const isLastMonth = month === republicanMonths.size - 1;
  const extraDays = isLongRepublicanYear(year) ? 6 : 5;
  return placeInTime(
    [day, republicanMonths.get(code) ?? '', yearName],
    newYear + month * 30,
    isLastMonth ? extraDays : 30,
  );
};

const countHebrewDays = (year: number): number => {
  const months = Math.floor((235 * year - 234) / 19);
  const days = months * 29 + Math.floor((12_084 + 13_753 * months) / partsPerDay);
  return (3 * (days + 1)) % 7 < 3 ? days + 1 : days;
};

const findHebrewNewYear = (year: number): number => {
  const [before, current, after] = [year - 1, year, year + 1].map(countHebrewDays);
  const delay = after - current === 356 ? 2 : current - before === 382 ? 1 : 0;
  return hebrewEpoch + current + delay;
};

const readHebrewDate = (day: number, code: string, year: number): OtherDate | undefined => {
  const month = [...hebrewMonths.keys()].indexOf(code);
  if (month < 0) return undefined;
  const newYear = findHebrewNewYear(year);
  const yearLength = findHebrewNewYear(year + 1) - newYear;
  const isLeapYear = yearLength > 360;
  const heshvan = yearLength % 10 === 5 ? 30 : 29;
  const kislev = yearLength % 10 === 3 ? 29 : 30;
  const adar = isLeapYear ? [30, 29] : [0, 29];
  const lengths = [30, heshvan, kislev, 29, 30, ...adar, 30, 29, 30, 29, 30, 29];
  const position = code === 'ADR' && !isLeapYear ? month + 1 : month;
  const start = lengths.slice(0, position).reduce((sum, length) => sum + length, newYear);
  return placeInTime([day, hebrewMonths.get(code) ?? '', String(year)], start, lengths[position]);
};

export const readOtherDate = (value: string): OtherDate | undefined => {
  const [, day = '0', code = '', year = ''] =
    /^(?:(\d{1,2}) )?([A-Z]{3,4}) (\d{1,4})$/i.exec(value) ?? [];
  if (!code) return undefined;
  const parts = [Number(day), code.toUpperCase(), Number(year)] as const;
  return readRepublicanDate(...parts) ?? readHebrewDate(...parts);
};
