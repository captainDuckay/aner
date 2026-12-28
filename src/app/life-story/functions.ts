import { parentsOf, partnershipsOf, siblingsOf } from '../family-tree/functions';
import { FamilyTree, LifeEvent, Partnership, Person } from '../family-tree/models';
import { Sex } from '../family-tree/types';
import { countOf, joinInWords } from '../text/functions';
import { LifeMoment } from './models';

const pronouns: Readonly<Record<Sex, { subject: string; possessive: string; was: string }>> = {
  male: { subject: 'He', possessive: 'His', was: 'was' },
  female: { subject: 'She', possessive: 'Her', was: 'was' },
  unknown: { subject: 'They', possessive: 'Their', was: 'were' },
};

const ordinals = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
];

const isExact = (event: LifeEvent | undefined): boolean =>
  /^\d{1,2} /.test(event?.date?.text ?? '');

export const ageAt = (person: Person, event: LifeEvent | undefined): number | undefined => {
  const [birth, date] = [person.birth?.date, event?.date];
  if (birth?.year === undefined || date?.year === undefined) return undefined;
  const isPrecise = isExact(person.birth) && isExact(event);
  const age = isPrecise ? Math.floor(date.sortValue - birth.sortValue) : date.year - birth.year;
  return age >= 0 ? age : undefined;
};

const describeAge = (person: Person, event: LifeEvent): string => {
  const age = ageAt(person, event);
  if (age === undefined || event === person.birth) return '';
  const isRounded = !(isExact(person.birth) && isExact(event));
  return `${isRounded ? 'about ' : ''}${age === 0 ? 'under 1' : age}`;
};

const isWithinLife = (person: Person, event: LifeEvent | undefined): event is LifeEvent => {
  const [born, died] = [person.birth?.date?.sortValue, person.death?.date?.sortValue];
  const when = event?.date;
  return (
    when?.year !== undefined &&
    (born === undefined || when.sortValue >= born) &&
    (died === undefined || when.sortValue <= died)
  );
};

const bySex = (sex: Sex, male: string, female: string, unknown: string): string =>
  ({ male, female, unknown })[sex];

const relativeMoments = (tree: FamilyTree, person: Person): readonly LifeMoment[] => {
  const moment = (relative: Person, event: LifeEvent | undefined, title: string) =>
    isWithinLife(person, event)
      ? [
          {
            key: `${relative.id}-${event.key}`,
            event,
            age: describeAge(person, event),
            relative,
            title,
          },
        ]
      : [];
  const { father, mother } = parentsOf(tree, person);
  const partnerships = partnershipsOf(tree, person);
  return [
    ...[father, mother].flatMap((parent) =>
      parent
        ? moment(parent, parent.death, `${bySex(parent.sex, 'Father', 'Mother', 'Parent')} died`)
        : [],
    ),
    ...siblingsOf(tree, person).flatMap((sibling) => {
      const role = bySex(sibling.sex, 'Brother', 'Sister', 'Sibling');
      return [
        ...moment(sibling, sibling.birth, `${role} born`),
        ...moment(sibling, sibling.death, `${role} died`),
      ];
    }),
    ...partnerships.flatMap(({ partner, children }) => [
      ...(partner ? moment(partner, partner.death, 'Partner died') : []),
      ...children.flatMap((child) => {
        const role = bySex(child.sex, 'Son', 'Daughter', 'Child');
        return [
          ...moment(child, child.birth, `${role} born`),
          ...moment(child, child.death, `${role} died`),
        ];
      }),
    ]),
  ];
};

export const listMoments = (tree: FamilyTree, person: Person): readonly LifeMoment[] => {
  const own = person.events.map((event): LifeMoment => ({
    key: event.key,
    event,
    age: describeAge(person, event),
    relative: undefined,
    title: event.label,
  }));
  const relatives = [...relativeMoments(tree, person)].sort(
    (a, b) => (a.event.date?.sortValue ?? 0) - (b.event.date?.sortValue ?? 0),
  );
  return relatives.reduce<readonly LifeMoment[]>((moments, moment) => {
    const when = moment.event.date?.sortValue ?? 0;
    const next = moments.findIndex(
      ({ event }) => event.date?.year !== undefined && event.date.sortValue > when,
    );
    const lastDated = moments.findLastIndex(({ event }) => event.date?.year !== undefined);
    const at = next >= 0 ? next : lastDated + 1;
    return [...moments.slice(0, at), moment, ...moments.slice(at)];
  }, own);
};

const describeWhen = (event: LifeEvent | undefined): string => {
  const text = event?.date?.text;
  if (!text) return '';
  if (/^\d{1,2} /.test(text)) return ` on ${text}`;
  if (/^(about|before|after|from|until) /.test(text)) return ` ${text}`;
  return text.includes(' – ') ? ` between ${text.replace(' – ', ' and ')}` : ` in ${text}`;
};

const describeWhere = (event: LifeEvent | undefined): string =>
  event?.place ? ` in ${event.place.split(',')[0].trim()}` : '';

const tellBirth = (tree: FamilyTree, person: Person): string => {
  const { birth, givenName } = person;
  const { father, mother } = parentsOf(tree, person);
  const parents = joinInWords([father, mother].flatMap((parent) => (parent ? [parent.name] : [])));
  const known = `${describeWhen(birth)}${describeWhere(birth)}`;
  if (!known && !parents) return '';
  const verb = birth?.tag === 'BIRT' || !birth ? 'born' : 'baptised';
  return `${givenName} was ${verb}${known}${parents ? `, the child of ${parents}` : ''}.`;
};

const tellSiblings = (tree: FamilyTree, person: Person): string => {
  const siblings = siblingsOf(tree, person);
  const all = [...siblings, person];
  if (siblings.length === 0 || all.some(({ birth }) => birth?.date?.year === undefined)) return '';
  const older = siblings.filter(
    ({ birth }) => (birth?.date?.sortValue ?? 0) < (person.birth?.date?.sortValue ?? 0),
  ).length;
  const { subject, was } = pronouns[person.sex];
  const place = ordinals[older];
  return place ? `${subject} ${was} the ${place} of ${all.length} known children.` : '';
};

const tellPartnership = (person: Person, { family, partner, children }: Partnership): string => {
  const { subject } = pronouns[person.sex];
  const marriage = family.events.find(({ tag }) => tag === 'MARR');
  const age = marriage && ageAt(person, marriage);
  const count = countOf(children.length, 'child', 'children');
  if (!partner) return children.length > 0 ? `${subject} had ${count}.` : '';
  if (marriage) {
    const aged = age === undefined ? '' : `, aged ${age}`;
    const family = children.length > 0 ? ` They had ${count}.` : '';
    return `${subject} married ${partner.name}${describeWhen(marriage)}${aged}.${family}`;
  }
  return children.length > 0 ? `${subject} had ${count} with ${partner.name}.` : '';
};

const tellDeath = (person: Person): string => {
  const { subject, was } = pronouns[person.sex];
  const { death } = person;
  if (!death || (!death.date && !death.place)) return '';
  const age = ageAt(person, death);
  const verb = death.tag === 'DEAT' ? 'died' : `${was} buried`;
  return `${subject} ${verb}${describeWhen(death)}${describeWhere(death)}${age === undefined ? '' : `, at the age of ${age}`}.`;
};

export const tellLife = (tree: FamilyTree, person: Person): string =>
  [
    tellBirth(tree, person),
    tellSiblings(tree, person),
    person.occupation
      ? `${pronouns[person.sex].possessive} occupation is recorded as ${person.occupation}.`
      : '',
    ...partnershipsOf(tree, person).map((partnership) => tellPartnership(person, partnership)),
    tellDeath(person),
  ]
    .filter(Boolean)
    .join(' ');
