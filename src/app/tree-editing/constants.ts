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
  citations: [],
};

export const customEventTag = 'EVEN';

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
export const newCitationIndex = -1;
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

export const associateRoles: Readonly<
  Record<AssociateRole, { readonly code: string; readonly word: string }>
> = {
  godparent: { code: 'GODP', word: 'Godparent' },
  witness: { code: 'WITN', word: 'Witness' },
  friend: { code: 'FRIEND', word: 'Friend' },
  neighbour: { code: 'NGHBR', word: 'Neighbour' },
};
