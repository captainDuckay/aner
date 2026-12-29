import { readDay } from '../dates/functions';
import { GedcomDate } from '../dates/models';
import { DateForm } from '../dates/types';
import {
  associatedWith,
  describeParent,
  describeUpbringing,
  kindOfParent,
  parentKindsOf,
  parentsIn,
  parentsOf,
  partnershipsOf,
  siblingsOf,
} from '../family-tree/functions';
import { Family, FamilyTree, LifeEvent, Partnership, Person } from '../family-tree/models';
import { ParentKind } from '../family-tree/types';
import { Sex } from '../family-tree/types';
import { bySex } from '../kinship-words/functions';
import { joinInWords, translate } from '../language/functions';
import { TranslationKey } from '../language/types';
import { LifeMoment } from './models';

const monthsPerYear = 12;
const msPerDay = 86_400_000;

const pronouns: Readonly<
  Record<Sex, { subject: TranslationKey; possessive: TranslationKey; was: TranslationKey }>
> = {
  male: { subject: 'lifeStory.he', possessive: 'lifeStory.his', was: 'lifeStory.was' },
  female: { subject: 'lifeStory.she', possessive: 'lifeStory.her', was: 'lifeStory.was' },
  unknown: {
    subject: 'lifeStory.they',
    possessive: 'lifeStory.their',
    was: 'lifeStory.were',
  },
};

const ordinals: readonly TranslationKey[] = [
  'lifeStory.first',
  'lifeStory.second',
  'lifeStory.third',
  'lifeStory.fourth',
  'lifeStory.fifth',
  'lifeStory.sixth',
  'lifeStory.seventh',
  'lifeStory.eighth',
  'lifeStory.ninth',
  'lifeStory.tenth',
];

const pronounsFor = ({ sex }: Person) => {
  const { subject, possessive, was } = pronouns[sex];
  return { subject: translate(subject), possessive: translate(possessive), was: translate(was) };
};

const isExact = (event: LifeEvent | undefined): boolean => event?.date?.form === 'day';

export const ageAt = (person: Person, event: LifeEvent | undefined): number | undefined => {
  const [birth, date] = [person.birth?.date, event?.date];
  if (birth?.year === undefined || date?.year === undefined) return undefined;
  const isPrecise = isExact(person.birth) && isExact(event);
  const age = isPrecise ? Math.floor(date.sortValue - birth.sortValue) : date.year - birth.year;
  return age >= 0 ? age : undefined;
};

const daysBetween = (first: GedcomDate, last: GedcomDate): number => {
  const [start, end] = [first, last].map((date) => {
    const { month, day } = readDay(date) ?? { month: 0, day: 1 };
    return Date.UTC(date.year ?? 0, month, day);
  });
  return Math.round((end - start) / msPerDay);
};

const tellAgeInFirstYear = (birth: GedcomDate, date: GedcomDate): string => {
  const months = Math.floor((date.sortValue - birth.sortValue) * monthsPerYear);
  if (months > 0) return translate('counts.months', { count: months });
  const days = daysBetween(birth, date);
  return days > 0 ? translate('counts.days', { count: days }) : translate('lifeStory.lessThanDay');
};

const tellAge = (person: Person, event: LifeEvent | undefined): string => {
  const age = ageAt(person, event);
  const [birth, date] = [person.birth?.date, event?.date];
  if (age === undefined || !birth || !date) return '';
  if (age > 0) return translate('lifeStory.ageInYears', { age });
  return isExact(person.birth) && isExact(event)
    ? tellAgeInFirstYear(birth, date)
    : translate('lifeStory.lessThanYear');
};

const describeAge = (person: Person, event: LifeEvent): string => {
  const age = ageAt(person, event);
  if (age === undefined || event === person.birth) return '';
  const isRounded = !(isExact(person.birth) && isExact(event));
  if (age === 0) return translate('lifeStory.underOneYear');
  return isRounded ? translate('lifeStory.about', { years: String(age) }) : String(age);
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
  const kinds = parentKindsOf(person);
  const partnerships = partnershipsOf(tree, person);
  const deathOf = (parent: Person | undefined, kind: ParentKind) =>
    parent
      ? moment(
          parent,
          parent.death,
          translate('lifeStory.relativeDied', { role: describeParent(parent, kind) }),
        )
      : [];
  return [
    ...deathOf(father, kinds.father),
    ...deathOf(mother, kinds.mother),
    ...associatedWith(tree, person)
      .filter(({ associate }) => associate.role === 'godparent')
      .flatMap(({ person: child }) => {
        const baptism = child.events.find(({ tag }) => tag === 'CHR' || tag === 'BAPM');
        const role = translate('familyTree.godchild');
        return moment(
          child,
          baptism ?? child.birth,
          baptism
            ? translate('lifeStory.relativeBaptised', { role })
            : translate('lifeStory.relativeBorn', { role }),
        );
      }),
    ...siblingsOf(tree, person).flatMap((sibling) => {
      const role = bySex(
        sibling.sex,
        translate('common.brother'),
        translate('common.sister'),
        translate('common.sibling'),
      );
      return [
        ...moment(sibling, sibling.birth, translate('lifeStory.relativeBorn', { role })),
        ...moment(sibling, sibling.death, translate('lifeStory.relativeDied', { role })),
      ];
    }),
    ...partnerships.flatMap(({ family, partner, children }) => [
      ...(partner ? moment(partner, partner.death, translate('lifeStory.partnerDied')) : []),
      ...children.flatMap((child) => {
        const role = bySex(
          child.sex,
          translate('common.son'),
          translate('common.daughter'),
          translate('common.child'),
        );
        return [
          ...(kindOfParent(child, family, person.id) === 'birth'
            ? moment(child, child.birth, translate('lifeStory.relativeBorn', { role }))
            : []),
          ...moment(child, child.death, translate('lifeStory.relativeDied', { role })),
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

const whenByForm: Readonly<Record<DateForm, (date: string) => string>> = {
  day: (date) => translate('lifeStory.onDate', { date }),
  month: (date) => translate('lifeStory.inYear', { date }),
  year: (date) => translate('lifeStory.inYear', { date }),
  qualified: (date) => ` ${date}`,
  between: (date) => {
    const [start, end] = date.split(' – ');
    return translate('lifeStory.betweenDates', { start, end });
  },
  phrase: (date) => ` (${date})`,
};

const describeWhen = (event: LifeEvent | undefined): string =>
  event?.date?.text ? whenByForm[event.date.form](event.date.text) : '';

const describeWhere = (event: LifeEvent | undefined): string =>
  event?.place ? translate('lifeStory.inPlace', { place: event.place.split(',')[0].trim() }) : '';

const nameParents = (tree: FamilyTree, person: Person, kind: ParentKind): string => {
  const families = person.parentFamilyIds.flatMap((id) => tree.families.get(id) ?? []);
  const namesIn = families.map((family) =>
    parentsIn(tree, family)
      .filter((parent) => kindOfParent(person, family, parent.id) === kind)
      .map(({ name }) => name),
  );
  return joinInWords(namesIn.find((names) => names.length > 0) ?? []);
};

const tellUpbringing = (tree: FamilyTree, person: Person): readonly string[] =>
  (['adopted', 'foster', 'step'] as const).map((kind) => {
    const parents = nameParents(tree, person, kind);
    return parents && describeUpbringing(person.givenName, parents, kind);
  });

const tellGodparents = (tree: FamilyTree, person: Person): string => {
  const names = person.associates
    .filter(({ role }) => role === 'godparent')
    .flatMap(({ personId }) => tree.people.get(personId)?.name ?? []);
  return names.length > 0
    ? translate('counts.godparents', { count: names.length, names: joinInWords(names) })
    : '';
};

const tellBirth = (tree: FamilyTree, person: Person): string => {
  const { birth, givenName } = person;
  const parents = nameParents(tree, person, 'birth');
  const known = `${describeWhen(birth)}${describeWhere(birth)}`;
  if (!known) {
    const key = person.isDeceased ? 'lifeStory.wasChildOf' : 'lifeStory.isChildOf';
    return parents && translate(key, { name: givenName, parents });
  }
  const verb =
    birth?.tag === 'BIRT' || !birth ? translate('lifeStory.born') : translate('lifeStory.baptised');
  const childOf = parents && translate('lifeStory.childOf', { parents });
  return translate('lifeStory.birth', {
    name: givenName,
    bornOrBaptised: verb,
    whenAndWhere: known,
    childOf,
  });
};

const tellSiblings = (tree: FamilyTree, person: Person): string => {
  const siblings = siblingsOf(tree, person);
  const all = [...siblings, person];
  if (siblings.length === 0 || all.some(({ birth }) => birth?.date?.year === undefined)) return '';
  const older = siblings.filter(
    ({ birth }) => (birth?.date?.sortValue ?? 0) < (person.birth?.date?.sortValue ?? 0),
  ).length;
  const { subject, was } = pronounsFor(person);
  const place = ordinals[older];
  return place
    ? translate('lifeStory.placeAmongSiblings', {
        subject,
        was,
        place: translate(place),
        count: all.length,
      })
    : '';
};

const isChildOfBoth = (child: Person, { id, fatherId, motherId }: Family): boolean => {
  const kinds = parentKindsOf(child, id);
  return [fatherId && kinds.father, motherId && kinds.mother].every(
    (kind) => kind !== 'step' && kind !== 'foster',
  );
};

const tellPartnership = (person: Person, partnership: Partnership): string => {
  const { family, partner } = partnership;
  const { subject } = pronounsFor(person);
  const children = partnership.children.filter((child) => isChildOfBoth(child, family));
  const marriage = family.events.find(({ tag }) => tag === 'MARR');
  const age = tellAge(person, marriage);
  const count = translate('counts.children', { count: children.length });
  if (!partner)
    return children.length > 0 ? translate('lifeStory.hadChildren', { subject, count }) : '';
  if (marriage) {
    const aged = age && translate('lifeStory.aged', { age });
    const family = children.length > 0 ? translate('lifeStory.theyHad', { count }) : '';
    return translate('lifeStory.marriage', {
      subject,
      partner: partner.name,
      when: describeWhen(marriage),
      aged,
      family,
    });
  }
  return children.length > 0
    ? translate('lifeStory.hadChildrenWith', { subject, count, partner: partner.name })
    : '';
};

const tellDeath = (person: Person): string => {
  const { subject, was } = pronounsFor(person);
  const { death } = person;
  if (!death || (!death.date && !death.place)) return '';
  const age = tellAge(person, death);
  const verb =
    death.tag === 'DEAT' ? translate('lifeStory.died') : translate('lifeStory.wasBuried', { was });
  const isSmall = ageAt(person, death) === 0;
  const aged = age && translate(isSmall ? 'lifeStory.old' : 'lifeStory.atAgeOf', { age });
  return `${subject} ${verb}${describeWhen(death)}${describeWhere(death)}${aged}.`;
};

export const tellLife = (tree: FamilyTree, person: Person): string =>
  [
    tellBirth(tree, person),
    ...tellUpbringing(tree, person),
    tellGodparents(tree, person),
    tellSiblings(tree, person),
    person.occupation
      ? translate('lifeStory.occupation', {
          possessive: pronounsFor(person).possessive,
          occupation: person.occupation,
        })
      : '',
    ...partnershipsOf(tree, person).map((partnership) => tellPartnership(person, partnership)),
    tellDeath(person),
  ]
    .filter(Boolean)
    .join(' ');
