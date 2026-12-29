import { joinInWords, translate } from '../language/functions';
import { TranslationKey } from '../language/types';

const stages: Readonly<Record<string, TranslationKey>> = {
  CHILD: 'eventEntry.child',
  INFANT: 'eventEntry.infant',
  STILLBORN: 'eventEntry.stillborn',
};

const limits: Readonly<Record<string, TranslationKey>> = {
  '<': 'eventEntry.under',
  '>': 'eventEntry.over',
  about: 'eventEntry.about',
};

const agePattern = /^(<|>|about)?\s*(?:(\d+)y)?\s*(?:(\d+)m)?\s*(?:(\d+)w)?\s*(?:(\d+)d)?$/i;
const agePlainPattern = /^(about) (.+)$/i;

const tellAmount = (amounts: readonly (string | undefined)[]): string => {
  const [years, ...parts] = amounts;
  if (years && !parts.some(Boolean)) return years;
  const units = ['counts.years', 'counts.months', 'counts.weeks', 'counts.days'] as const;
  return joinInWords(
    amounts.flatMap((amount, index) =>
      amount ? [translate(units[index], { count: Number(amount) })] : [],
    ),
  );
};

export const describeRecordedAge = (recorded: string): string => {
  const written = recorded.trim();
  const stage = stages[written.toUpperCase()];
  if (stage) return translate(stage);
  if (!written || written === '0') return '';
  const [, plainLimit, plainAge] = agePlainPattern.exec(written) ?? [];
  const [, limit = plainLimit, ...amounts] = agePattern.exec(written) ?? [];
  const age = amounts.some(Boolean) ? tellAmount(amounts) : (plainAge ?? written);
  const word = limits[limit?.toLowerCase() ?? ''];
  return word ? translate(word, { age }) : age;
};
