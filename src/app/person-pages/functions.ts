import { readDay } from '../dates/functions';
import { GedcomDate } from '../dates/models';
import {
  parentsOf,
  partnershipsOf,
  privateName,
  siblingsOf,
  unknownName,
} from '../family-tree/functions';
import { FamilyTree, LifeEvent, Person } from '../family-tree/models';
import { currentLanguage, currentLocale, joinInWords, translate } from '../language/functions';
import { tellLife } from '../life-story/functions';
import { describeCrop, findPortrait, thumbnailName } from '../photos/functions';
import { publishedTreeId } from '../published-site/constants';
import { normaliseForSearch } from '../text/functions';
import {
  longestDescription,
  mostPages,
  peoplePerList,
  personPagesFolder,
  unknownAddress,
} from './constants';
import { Page, PersonPagesInput, Relatives, TextFile } from './models';

type PagePaths = ReadonlyMap<string, string>;

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const shorten = (text: string): string =>
  text.length <= longestDescription
    ? text
    : `${text.slice(0, longestDescription).replace(/\s+\S*$/, '')}…`;

const nameOfPage = ({ id, name }: Person): string => {
  const words = normaliseForSearch(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const safeId = id.replace(/[^A-Za-z0-9]/g, (sign) => `_${sign.charCodeAt(0).toString(16)}`);
  return [words, safeId].filter(Boolean).join('-');
};

const isNamed = ({ name }: Person): boolean => ![privateName(), unknownName()].includes(name);

// A page with nothing but a name helps nobody who finds it, and makes the others count for less.
const hasSomethingToTell = (tree: FamilyTree, person: Person): boolean =>
  person.events.length > 0 || person.notes.length > 0 || tellLife(tree, person) !== '';

const townOf = (event: LifeEvent | undefined): string => event?.place.split(',')[0].trim() ?? '';

const toIsoDate = (date: GedcomDate | undefined): string | undefined => {
  if (date?.year === undefined || date.era !== 'common' || date.year < 1) return undefined;
  if (!['day', 'month', 'year'].includes(date.form)) return undefined;
  const year = String(date.year).padStart(4, '0');
  const day = readDay(date);
  return day
    ? [year, ...[day.month + 1, day.day].map((part) => String(part).padStart(2, '0'))].join('-')
    : year;
};

const pageAddress = (path: string): string =>
  `${unknownAddress}${path.replace(/index\.html$/, '')}`;

const describeForSearch = (
  tree: FamilyTree,
  person: Person,
  paths: PagePaths,
  picture: string | undefined,
): object => {
  const refer = (relative: Person | undefined) => {
    const path = relative && paths.get(relative.id);
    return relative && isNamed(relative)
      ? { '@type': 'Person', name: relative.name, url: path && pageAddress(path) }
      : undefined;
  };
  const referAll = (people: readonly (Person | undefined)[]) => {
    const known = people.map(refer).filter((relative) => relative !== undefined);
    return known.length > 0 ? known : undefined;
  };
  const place = (event: LifeEvent | undefined) =>
    event?.place ? { '@type': 'Place', name: event.place } : undefined;
  const { father, mother } = parentsOf(tree, person);
  const partnerships = partnershipsOf(tree, person);
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: person.name,
    givenName: person.givenName || undefined,
    familyName: person.surname || undefined,
    alternateName: person.otherNames.map(({ name }) => name),
    birthDate: person.birth?.tag === 'BIRT' ? toIsoDate(person.birth.date) : undefined,
    birthPlace: person.birth?.tag === 'BIRT' ? place(person.birth) : undefined,
    deathDate: person.death?.tag === 'DEAT' ? toIsoDate(person.death.date) : undefined,
    deathPlace: person.death?.tag === 'DEAT' ? place(person.death) : undefined,
    jobTitle: person.occupation || undefined,
    image: picture && `${unknownAddress}${picture}`,
    parent: referAll([father, mother]),
    spouse: referAll(partnerships.map(({ partner }) => partner)),
    children: referAll(partnerships.flatMap(({ children }) => children)),
    sibling: referAll(siblingsOf(tree, person)),
  };
};

const writePage = (site: string, page: Page): TextFile => {
  const address = pageAddress(page.path);
  const meta = (kind: 'name' | 'property', name: string, content: string): string =>
    `<meta ${kind}="${name}" content="${escapeHtml(content)}" />`;
  return {
    path: page.path,
    text: [
      '<!doctype html>',
      `<html lang="${currentLanguage()}">`,
      '<head>',
      '<meta charset="utf-8" />',
      `<title>${escapeHtml(page.title)}</title>`,
      '<meta name="viewport" content="width=device-width, initial-scale=1" />',
      meta('name', 'description', page.description),
      `<link rel="canonical" href="${address}" />`,
      '<link rel="icon" type="image/svg+xml" href="../icon.svg" />',
      '<link rel="stylesheet" href="../people.css" />',
      meta('property', 'og:type', page.facts ? 'profile' : 'website'),
      meta('property', 'og:site_name', site),
      meta('property', 'og:title', page.title),
      meta('property', 'og:description', page.description),
      meta('property', 'og:url', address),
      page.picture && meta('property', 'og:image', `${unknownAddress}${page.picture}`),
      page.facts &&
        `<script type="application/ld+json">${JSON.stringify(page.facts).replaceAll('<', '\\u003c')}</script>`,
      '</head>',
      '<body>',
      page.facts && `<header><a href="../">${escapeHtml(site)}</a></header>`,
      `<main>${page.body}</main>`,
      '<footer>',
      `<a href="./">${escapeHtml(translate('personPages.everyone'))}</a>`,
      `<a href="https://aner.app/">${escapeHtml(translate('publishedTree.poweredBy'))}</a>`,
      '</footer>',
      '</body>',
      '</html>',
      '',
    ]
      .filter((line) => line !== undefined)
      .join('\n'),
  };
};

const linkToPerson = (person: Person, paths: PagePaths): string => {
  const path = paths.get(person.id);
  const name = escapeHtml(person.name);
  const years = person.lifespan ? ` <small>${escapeHtml(person.lifespan)}</small>` : '';
  return `${path ? `<a href="${path.replace(`${personPagesFolder}/`, '')}">${name}</a>` : name}${years}`;
};

const listRelatives = (tree: FamilyTree, person: Person): readonly Relatives[] => {
  const { father, mother } = parentsOf(tree, person);
  const partnerships = partnershipsOf(tree, person);
  return [
    { label: translate('relatives.parents'), people: [father, mother] },
    { label: translate('relatives.siblings'), people: siblingsOf(tree, person) },
    {
      label: translate('familyTree.partners'),
      people: partnerships.map(({ partner }) => partner),
    },
    {
      label: translate('relatives.children'),
      people: partnerships.flatMap(({ children }) => children),
    },
  ]
    .map(({ label, people }) => ({
      label,
      people: people.filter((relative) => relative !== undefined).filter(isNamed),
    }))
    .filter(({ people }) => people.length > 0);
};

const writeEvent = ({ label, detail, date, place, notes }: LifeEvent): string => {
  const facts = [date?.text, place].filter(Boolean).join(', ');
  return [
    `<li><h3>${escapeHtml(label)}</h3>`,
    facts && `<p>${escapeHtml(facts)}</p>`,
    detail && `<p>${escapeHtml(detail)}</p>`,
    ...notes.map(({ text }) => `<p class="note">${escapeHtml(text)}</p>`),
    '</li>',
  ].join('');
};

const writePerson = (
  { tree, title, thumbnails }: PersonPagesInput,
  person: Person,
  path: string,
  paths: PagePaths,
): TextFile => {
  const portrait = findPortrait(person, () => true);
  const small = portrait && thumbnails[thumbnailName(portrait.file, describeCrop(portrait.crop))];
  const photoOf = translate('common.photoOf', { person: person.name });
  const story = tellLife(tree, person);
  const years = person.lifespan ? ` (${person.lifespan})` : '';
  const town = townOf(person.birth) || townOf(person.death);
  const name = `${person.name}${years}`;
  const section = (heading: string, content: string): string =>
    content && `<section><h2>${escapeHtml(heading)}</h2>${content}</section>`;
  const treeAddress = `../#/tree/${publishedTreeId}/person/${encodeURIComponent(person.id)}`;
  return writePage(title, {
    path,
    title: `${[name, town].filter(Boolean).join(', ')} – ${title}`,
    description: shorten(
      story || translate('personPages.inFamilyTree', { person: name, tree: title }),
    ),
    picture: small && portrait.file,
    facts: describeForSearch(tree, person, paths, small && portrait.file),
    body: [
      small && `<img src="../${escapeHtml(small)}" alt="${escapeHtml(photoOf)}" />`,
      `<h1>${escapeHtml(person.name)}</h1>`,
      person.lifespan && `<p class="years">${escapeHtml(person.lifespan)}</p>`,
      story && `<p class="story">${escapeHtml(story)}</p>`,
      `<p><a class="button" href="${escapeHtml(treeAddress)}">`,
      `${escapeHtml(translate('personPages.seeInTree'))}</a></p>`,
      section(
        translate('common.life'),
        person.events.length > 0 ? `<ol>${person.events.map(writeEvent).join('')}</ol>` : '',
      ),
      section(
        translate('personProfile.family'),
        listRelatives(tree, person)
          .map(
            ({ label, people }) =>
              `<h3>${escapeHtml(label)}</h3><ul>${people
                .map((relative) => `<li>${linkToPerson(relative, paths)}</li>`)
                .join('')}</ul>`,
          )
          .join(''),
      ),
      section(
        translate('personPages.notes'),
        person.notes.map(({ text }) => `<p class="note">${escapeHtml(text)}</p>`).join(''),
      ),
    ].join(''),
  });
};

const listPath = (index: number): string =>
  `${personPagesFolder}/${index === 0 ? 'index' : `list-${index + 1}`}.html`;

const commonSurnames = (people: readonly Person[], count: number): readonly string[] =>
  [...Map.groupBy(people, ({ surname }) => surname)]
    .filter(([surname]) => surname)
    .sort(([, a], [, b]) => b.length - a.length)
    .slice(0, count)
    .map(([surname]) => surname);

const surnamesInDescription = 5;

const describeTree = (tree: FamilyTree): string => {
  const people = [...tree.people.values()].filter(isNamed);
  const names = joinInWords(commonSurnames(people, surnamesInDescription));
  const count = people.length;
  return names
    ? translate('counts.peopleInTreeWithNames', { count, names })
    : translate('counts.peopleInTree', { count });
};

export const describeSite = (tree: FamilyTree, title: string): string =>
  `${title}. ${describeTree(tree)}`;

const writeLists = (
  { tree, title }: PersonPagesInput,
  people: readonly Person[],
  paths: PagePaths,
): readonly TextFile[] => {
  const parts = Array.from({ length: Math.ceil(people.length / peoplePerList) }, (_, index) =>
    people.slice(index * peoplePerList, (index + 1) * peoplePerList),
  );
  const heading = translate('personPages.everyone');
  const links = parts.map((part, index) => {
    const range = [part[0], part[part.length - 1]].map(({ surname, name }) => surname || name);
    const href = index === 0 ? './' : listPath(index).replace(`${personPagesFolder}/`, '');
    return `<a href="${href}">${escapeHtml([...new Set(range)].join(' – '))}</a>`;
  });
  return parts.map((part, index) =>
    writePage(title, {
      path: listPath(index),
      title: `${heading}${index > 0 ? ` (${index + 1})` : ''} – ${title}`,
      description: shorten(describeSite(tree, title)),
      picture: undefined,
      facts: undefined,
      body: [
        `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(describeTree(tree))}</p>`,
        `<p><a class="button" href="../">${escapeHtml(translate('personPages.openTree'))}</a></p>`,
        parts.length > 1 ? `<nav>${links.join(' ')}</nav>` : '',
        ...[...Map.groupBy(part, ({ surname }) => surname)].map(
          ([surname, family]) =>
            `<section><h2>${escapeHtml(surname || translate('personPages.withoutSurname'))}</h2>` +
            `<ul>${family.map((person) => `<li>${linkToPerson(person, paths)}</li>`).join('')}</ul></section>`,
        ),
      ].join(''),
    }),
  );
};

// Finished pages that search engines can read, with one for everybody there is something to tell of.
export const writePersonPages = (input: PersonPagesInput): readonly TextFile[] => {
  const { compare } = new Intl.Collator(currentLocale());
  const people = [...input.tree.people.values()]
    .filter(isNamed)
    .sort((a, b) => compare(a.surname, b.surname) || compare(a.name, b.name));
  const told = people
    .filter((person) => hasSomethingToTell(input.tree, person))
    .slice(0, mostPages);
  const paths = new Map(
    told.map((person) => [person.id, `${personPagesFolder}/${nameOfPage(person)}.html`]),
  );
  return [
    ...writeLists(input, people, paths),
    ...told.map((person) => writePerson(input, person, paths.get(person.id) ?? '', paths)),
  ];
};
