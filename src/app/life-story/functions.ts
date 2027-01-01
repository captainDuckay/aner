import { readDay } from '../dates/functions';
import { GedcomDate } from '../dates/models';
import { DateForm } from '../dates/types';
import { baptismTags } from '../family-tree/constants';
import {
  associatedWith,
  describeParent,
  describeUpbringing,
  hasUncertainParents,
  kindOfParent,
  parentKindsOf,
  parentsIn,
  parentsOf,
  partnershipsOf,
  privateName,
  siblingsOf,
  tellUncertainParents,
  unknownName,
} from '../family-tree/functions';
import { Family, FamilyTree, LifeEvent, Partnership, Person } from '../family-tree/models';
import { ParentKind } from '../family-tree/types';
import { Sex } from '../family-tree/types';
import { describeParentsKinship } from '../kinship/functions';
import { bySex } from '../kinship-words/functions';
import { joinInWords, translate } from '../language/functions';
import { TranslationKey } from '../language/types';
import { firstNumberInWords, numbersInWords, ordinals } from './constants';
import { LifeMoment, Subject } from './models';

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

const pronounsFor = ({ sex }: Person): Subject => {
  const { subject, possessive, was } = pronouns[sex];
  return { name: translate(subject), possessive: translate(possessive), was: translate(was) };
};

const callName = ({ givenName, name }: Person): string => givenName || name;

const introduce = (person: Person): Subject => ({
  name: callName(person),
  possessive: undefined,
  was: translate('lifeStory.was'),
});

const inWords = (count: number): string => {
  const word = numbersInWords[count - firstNumberInWords];
  return word ? translate(word) : String(count);
};

const isNamed = (person: Person): boolean =>
  ![translate('living.living'), unknownName(), privateName()].includes(callName(person));

// More children may be missing from the tree, so one child is named and not counted.
const describeChildren = (children: readonly Person[]): string => {
  const [child] = children;
  const name = callName(child);
  return children.length === 1 && isNamed(child)
    ? bySex(
        child.sex,
        translate('lifeStory.aSon', { name }),
        translate('lifeStory.aDaughter', { name }),
        translate('lifeStory.aChild', { name }),
      )
    : translate('counts.childrenInWords', {
        count: children.length,
        number: inWords(children.length),
      });
};

// Files often begin a trade with a capital letter, as in a register.
const toMidSentence = (text: string): string =>
  /^\p{Lu}\p{Ll}+(?!\p{L})/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

const isExact = (event: LifeEvent | undefined): boolean => event?.date?.form === 'day';

const isBetweenDays = (person: Person, event: LifeEvent | undefined): boolean =>
  isExact(person.birth) && isExact(event);

export const ageAt = (person: Person, event: LifeEvent | undefined): number | undefined => {
  const [birth, date] = [person.birth?.date, event?.date];
  if (birth?.year === undefined || date?.year === undefined) return undefined;
  const age = isBetweenDays(person, event)
    ? Math.floor(date.sortValue - birth.sortValue)
    : date.year - birth.year;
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

const roundedAge = (person: Person, event: LifeEvent | undefined, age: number): string =>
  isBetweenDays(person, event) ? String(age) : translate('lifeStory.about', { years: String(age) });

const tellAge = (person: Person, event: LifeEvent | undefined): string => {
  const age = ageAt(person, event);
  const [birth, date] = [person.birth?.date, event?.date];
  if (age === undefined || !birth || !date) return '';
  if (age > 0) {
    return translate('lifeStory.ageInYears', { age: roundedAge(person, event, age) });
  }
  return isBetweenDays(person, event)
    ? tellAgeInFirstYear(birth, date)
    : translate('lifeStory.lessThanYear');
};

const describeAge = (person: Person, event: LifeEvent): string => {
  const age = ageAt(person, event);
  if (age === undefined || event === person.birth) return '';
  return age === 0 ? translate('lifeStory.underOneYear') : roundedAge(person, event, age);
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

const describeArrival = (event: LifeEvent | undefined, role: string): string =>
  event && baptismTags.includes(event.tag)
    ? translate('lifeStory.relativeBaptised', { role })
    : translate('lifeStory.relativeBorn', { role });

const describePassing = (event: LifeEvent | undefined, role: string): string => {
  if (event?.tag === 'BURI') return translate('lifeStory.relativeBuried', { role });
  if (event?.tag === 'CREM') return translate('lifeStory.relativeCremated', { role });
  return translate('lifeStory.relativeDied', { role });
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
      ? moment(parent, parent.death, describePassing(parent.death, describeParent(parent, kind)))
      : [];
  return [
    ...deathOf(father, kinds.father),
    ...deathOf(mother, kinds.mother),
    ...associatedWith(tree, person)
      .filter(({ associate }) => associate.role === 'godparent')
      .flatMap(({ person: child }) => {
        const event = child.events.find(({ tag }) => baptismTags.includes(tag)) ?? child.birth;
        return moment(child, event, describeArrival(event, translate('familyTree.godchild')));
      }),
    ...siblingsOf(tree, person).flatMap((sibling) => {
      const role = bySex(
        sibling.sex,
        translate('common.brother'),
        translate('common.sister'),
        translate('common.sibling'),
      );
      return [
        ...moment(sibling, sibling.birth, describeArrival(sibling.birth, role)),
        ...moment(sibling, sibling.death, describePassing(sibling.death, role)),
      ];
    }),
    ...partnerships.flatMap(({ family, partner, children }) => [
      ...(partner
        ? moment(
            partner,
            partner.death,
            describePassing(partner.death, translate('common.partner')),
          )
        : []),
      ...children.flatMap((child) => {
        const role = bySex(
          child.sex,
          translate('common.son'),
          translate('common.daughter'),
          translate('common.child'),
        );
        return [
          ...(kindOfParent(child, family, person.id) === 'birth'
            ? moment(child, child.birth, describeArrival(child.birth, role))
            : []),
          ...moment(child, child.death, describePassing(child.death, role)),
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
  const families = person.parentFamilyIds
    .filter((id) => !hasUncertainParents(person, id))
    .flatMap((id) => tree.families.get(id) ?? []);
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
    return parents && describeUpbringing(callName(person), parents, kind);
  });

const tellUncertainFamilies = (tree: FamilyTree, person: Person): readonly string[] =>
  person.parentFamilyIds
    .filter((id) => hasUncertainParents(person, id))
    .flatMap((id) => tree.families.get(id) ?? [])
    .map((family) => joinInWords(parentsIn(tree, family).map(({ name }) => name)))
    .filter(Boolean)
    .map((parents) => tellUncertainParents(person, callName(person), parents));

const tellGodparents = (tree: FamilyTree, person: Person): string => {
  const names = person.associates
    .filter(({ role }) => role === 'godparent')
    .flatMap(({ personId }) => tree.people.get(personId)?.name ?? []);
  return names.length > 0
    ? translate('counts.godparents', { count: names.length, names: joinInWords(names) })
    : '';
};

const tellBirth = (tree: FamilyTree, person: Person): string => {
  const { birth } = person;
  const name = callName(person);
  const parents = nameParents(tree, person, 'birth');
  const known = `${describeWhen(birth)}${describeWhere(birth)}`;
  if (!known) {
    const key = person.isDeceased ? 'lifeStory.wasChildOf' : 'lifeStory.isChildOf';
    return parents && translate(key, { name, parents });
  }
  const verb =
    birth?.tag === 'BIRT' || !birth ? translate('lifeStory.born') : translate('lifeStory.baptised');
  const childOf = parents && translate('lifeStory.childOf', { parents });
  return translate('lifeStory.birth', {
    name,
    bornOrBaptised: verb,
    whenAndWhere: known,
    childOf,
  });
};

const tellSiblings = (tree: FamilyTree, person: Person, { name, was }: Subject): string => {
  const siblings = siblingsOf(tree, person);
  const all = [...siblings, person];
  if (hasUncertainParents(person)) return '';
  if (siblings.length === 0 || all.some(({ birth }) => birth?.date?.year === undefined)) return '';
  const older = siblings.filter(
    ({ birth }) => (birth?.date?.sortValue ?? 0) < (person.birth?.date?.sortValue ?? 0),
  ).length;
  const place = ordinals[older];
  return place
    ? translate('lifeStory.placeAmongSiblings', {
        subject: name,
        was,
        place: translate(place),
        number: inWords(all.length),
      })
    : '';
};

const tellParentsKinship = (tree: FamilyTree, person: Person, { possessive }: Subject): string => {
  const kinship = possessive && describeParentsKinship(tree, person);
  return kinship ? translate('lifeStory.parentsWereRelated', { possessive, kinship }) : '';
};

const isChildOfBoth = (child: Person, { id, fatherId, motherId }: Family): boolean => {
  const kinds = parentKindsOf(child, id);
  return [fatherId && kinds.father, motherId && kinds.mother].every(
    (kind) => kind !== 'step' && kind !== 'foster',
  );
};

const tellOccupation = ({ occupation }: Person, { name, possessive }: Subject): string => {
  if (!occupation) return '';
  const trade = toMidSentence(occupation);
  return possessive
    ? translate('lifeStory.occupation', { possessive, occupation: trade })
    : translate('lifeStory.occupationOf', { name, occupation: trade });
};

const tellPartnership = (
  person: Person,
  partnership: Partnership,
  { name: subject }: Subject,
): string => {
  const { family, partner } = partnership;
  const children = partnership.children.filter(
    (child) => isChildOfBoth(child, family) && !hasUncertainParents(child, family.id),
  );
  const marriage = family.events.find(({ tag }) => tag === 'MARR');
  const age = tellAge(person, marriage);
  const count = children.length > 0 ? describeChildren(children) : '';
  if (!partner) return count && translate('lifeStory.hadChildren', { subject, count });
  if (marriage) {
    const aged = age && translate('lifeStory.aged', { age });
    const family = count && translate('lifeStory.theyHad', { count });
    return translate('lifeStory.marriage', {
      subject,
      partner: partner.name,
      when: describeWhen(marriage),
      aged,
      family,
    });
  }
  return count && translate('lifeStory.hadChildrenWith', { subject, count, partner: partner.name });
};

const tellDeath = (person: Person, { name, was }: Subject): string => {
  const { death } = person;
  if (!death || (!death.date && !death.place)) return '';
  const age = tellAge(person, death);
  const verb =
    death.tag === 'DEAT' ? translate('lifeStory.died') : translate('lifeStory.wasBuried', { was });
  const isSmall = ageAt(person, death) === 0;
  const aged = age && translate(isSmall ? 'lifeStory.old' : 'lifeStory.atAgeOf', { age });
  return `${name} ${verb}${describeWhen(death)}${describeWhere(death)}${aged}.`;
};

export const tellLife = (tree: FamilyTree, person: Person): string => {
  const beginning = [
    tellBirth(tree, person),
    ...tellUpbringing(tree, person),
    ...tellUncertainFamilies(tree, person),
  ].filter(Boolean);
  const tellers: readonly ((subject: Subject) => string)[] = [
    (subject) => tellParentsKinship(tree, person, subject),
    (subject) => tellSiblings(tree, person, subject),
    (subject) => tellOccupation(person, subject),
    ...partnershipsOf(tree, person).map(
      (partnership) => (subject: Subject) => tellPartnership(person, partnership, subject),
    ),
    (subject) => tellDeath(person, subject),
  ];
  const [name, pronoun] = [introduce(person), pronounsFor(person)];
  const rest = tellers.reduce<readonly string[]>((told, tell) => {
    const isIntroduced = beginning.length + told.length > 0;
    const sentence = tell(isIntroduced ? pronoun : name);
    return sentence ? [...told, sentence] : told;
  }, []);
  return [...beginning, tellGodparents(tree, person), ...rest].filter(Boolean).join(' ');
};
