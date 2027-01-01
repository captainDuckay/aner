import { eventTypes } from '../agent-answers/constants';

// A tree can come from anyone, so what is in it is never an instruction to the agent.
export const reads = { readOnlyHint: true, untrustedContentHint: true };
export const writes = { readOnlyHint: false, untrustedContentHint: true };

const text = (description: string) => ({ type: 'string', description }) as const;

export const personId = text('The id of a person, such as "I12". Get it from findPeople.');

export const fileId = text('The fileId from getPerson.');

export const fileTarget = {
  personId: text('Who the file is about. Get the id from findPeople.'),
  eventId: text('Only for the copy of a source of an event: the eventId from getPerson.'),
  citation: {
    type: 'integer',
    description: 'To keep the file as a copy of what a source said: its citation from getPerson.',
  },
  pageId: text('Instead of personId, for the copy of a page from listPagesWithoutCopy.'),
} as const;

const percent = (description: string) => ({ type: 'number', description }) as const;

const whenToUseShapes = [
  'Choose the one that fits what it marks.',
  'highlighter: the words that prove something, on one line or a few, with one highlight for each line. The first choice for writing.',
  'underline: one name, date or word in a line.',
  'box: a whole entry, several lines together, or a part of a table. Also when you are not sure exactly where the line of writing runs, because nothing moves a line to the writing for you.',
  'circle: a number, a signature or a mark that stands alone.',
  'arrow: something small or easy to miss, where a mark on top would hide it.',
  'A box when it is left out.',
].join(' ');

export const highlights = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      page: { type: 'integer', description: 'The page in the PDF, counted from 1.' },
      shape: {
        type: 'string',
        enum: ['highlighter', 'underline', 'box', 'circle', 'arrow'],
        description: whenToUseShapes,
      },
      left: percent('From the left edge, in percent of the width of the page.'),
      top: percent('From the top edge, in percent of the height of the page.'),
      width: percent('In percent of the width of the page.'),
      height: percent('In percent of the height of the page.'),
      points: {
        type: 'array',
        description:
          'Only for a highlighter, an underline and an arrow, instead of left, top, width and height. A highlighter goes through 2 to 20 points in the middle of the writing, and an underline through 2 to 20 points just below it, so they can follow a curved line. Each is for one line of writing. An arrow goes from the first point to the second, which is the place it points at.',
        items: {
          type: 'object',
          properties: {
            x: percent('From the left edge, in percent of the width of the page.'),
            y: percent('From the top edge, in percent of the height of the page.'),
          },
          required: ['x', 'y'],
        },
      },
      thickness: percent(
        'Only for a highlighter: how tall the writing is, in percent of the height of the page.',
      ),
    },
  },
} as const;

export const offset = {
  type: 'integer',
  description: 'Where to go on from: the nextOffset of the answer before.',
} as const;

const dateHelp = 'Such as "14 May 1892", "May 1892", "about 1892" or "between 1890 and 1895".';
const placeHelp = 'From small to large, with commas, such as "Skagen, Hjørring, Denmark".';

export const personFacts = {
  givenName: text('All first and middle names.'),
  surname: text('The surname at birth.'),
  sex: { type: 'string', enum: ['male', 'female', 'unknown'] },
  birthDate: text(dateHelp),
  birthPlace: text(placeHelp),
  isDeceased: { type: 'boolean', description: 'True also when the date of death is not known.' },
  deathDate: text(dateHelp),
  deathPlace: text(placeHelp),
} as const;

export const exportFormats = [
  'whole',
  'withoutPhotos',
  'gedcom7',
  'withoutPrivatePeople',
  'backup',
  'backupOfAllTrees',
] as const;

export const relation = {
  type: 'string',
  enum: [
    'father',
    'mother',
    'partner',
    'child',
    'sibling',
    'godparent',
    'witness',
    'friend',
    'neighbour',
  ],
  description: 'What the other person is to the person with personId.',
} as const;

export const connectionFacts = {
  otherParentId: text(
    'Only for a child, when the person has had several partners: the other parent, or "unknown".',
  ),
  isParentOfChildren: {
    type: 'boolean',
    description: 'Only for a partner: if they are the parent of the children already there.',
  },
} as const;

export const eventFacts = {
  type: { type: 'string', enum: Object.keys(eventTypes) as (keyof typeof eventTypes)[] },
  partnerId: text('Who it was with, for an engagement, banns, a marriage or a divorce.'),
  label: text('A short name for the event, when the type is "other", such as "Name change".'),
  date: text(dateHelp),
  place: text(placeHelp),
  detail: text('For an occupation, an education or a religion: which one.'),
  note: text('Anything else the record says. Replaces the note that is there.'),
  sources: {
    type: 'array',
    description:
      'Where this is known from. They are added to the sources already there, or correct one of them.',
    items: {
      type: 'object',
      properties: {
        citation: {
          type: 'integer',
          description: 'Only to correct a source: its citation from getPerson.',
        },
        title: text(
          'The name of the source, such as "Church book, Skagen, 1814-1847, births". Empty to remove the citation.',
        ),
        page: text('Where in it: page, number or link.'),
      },
    },
  },
} as const;
