import { AssociateRole, ParentKind } from '../family-tree/types';
import { EventDraft, PersonDraft } from './models';

export const emptyPerson: PersonDraft = {
  givenName: '',
  surname: '',
  sex: 'unknown',
  birthDate: '',
  birthPlace: '',
  isDeceased: false,
  deathDate: '',
  deathPlace: '',
};

export const emptyEvent: EventDraft = {
  tag: 'RESI',
  customLabel: '',
  detail: '',
  date: '',
  place: '',
  note: '',
  references: [],
};

export const customEventTag = 'EVEN';

// GEDCOM has no event for this, so it is saved as a custom one with a name everyone understands.
export const nameChangeTag = 'EVEN NAME';

export const personEventTags: readonly string[] = [
  'BIRT',
  'CHR',
  'CONF',
  'RESI',
  'CENS',
  'OCCU',
  'EDUC',
  'GRAD',
  'EMIG',
  'IMMI',
  'NATU',
  'RELI',
  nameChangeTag,
  'RETI',
  'WILL',
  'DEAT',
  'BURI',
  'CREM',
  'PROB',
  customEventTag,
];

export const coupleEventTags: readonly string[] = ['ENGA', 'MARB', 'MARR', 'DIV', customEventTag];

export const newNoteIndex = -1;
export const newReferenceIndex = -1;
export const newSearchIndex = -1;
export const dismissedTag = '_ANERSKIP';

export const idPrefixes: Readonly<Record<string, string>> = {
  INDI: 'I',
  FAM: 'F',
  SOUR: 'S',
  NOTE: 'N',
  SNOTE: 'N',
  OBJE: 'O',
  REPO: 'R',
  SUBM: 'U',
};

export const parentKindWords: Readonly<Record<ParentKind, string>> = {
  birth: 'Natural',
  adopted: 'Adopted',
  foster: 'Foster',
  step: 'Step',
};

// The standard has no word for a stepchild.
export const pedigreeWords: Readonly<Record<ParentKind, string>> = {
  birth: 'birth',
  adopted: 'adopted',
  foster: 'foster',
  step: '',
};

export const associateRoles: Readonly<Record<AssociateRole, string>> = {
  godparent: 'Godparent',
  witness: 'Witness',
  friend: 'Friend',
  neighbour: 'Neighbour',
};
