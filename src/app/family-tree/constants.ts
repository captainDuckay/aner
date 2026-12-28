import { Evidence } from './types';

export const unknownName = 'Name unknown';

export const longestLikelyLifeYears = 110;

export const birthTags: readonly string[] = ['BIRT', 'CHR', 'BAPM'];
export const deathTags: readonly string[] = ['DEAT', 'BURI', 'CREM'];

export const eventLabels: Readonly<Record<string, string>> = {
  ADOP: 'Adoption',
  ANUL: 'Annulment',
  BAPM: 'Baptism',
  BARM: 'Bar mitzvah',
  BIRT: 'Birth',
  BLES: 'Blessing',
  BURI: 'Burial',
  CENS: 'Census',
  CHR: 'Baptism',
  CHRA: 'Adult baptism',
  CONF: 'Confirmation',
  CREM: 'Cremation',
  DEAT: 'Death',
  DIV: 'Divorce',
  EDUC: 'Education',
  EMIG: 'Emigration',
  ENGA: 'Engagement',
  EVEN: 'Event',
  FACT: 'Fact',
  GRAD: 'Graduation',
  IMMI: 'Immigration',
  MARB: 'Banns',
  MARL: 'Marriage licence',
  MARR: 'Marriage',
  NATI: 'Nationality',
  NATU: 'Naturalisation',
  OCCU: 'Occupation',
  ORDN: 'Ordination',
  PROB: 'Probate',
  RELI: 'Religion',
  RESI: 'Residence',
  RETI: 'Retirement',
  TITL: 'Title',
  WILL: 'Will',
  'MYHERITAGE:REL_OTHER': 'Relationship',
  'MYHERITAGE:REL_PARTNERS': 'Partners',
  'MYHERITAGE:REL_UNKNOWN': 'Relationship',
};

export const evidenceLabels: Readonly<Record<Evidence, string>> = {
  cited: 'Source cited',
  noted: 'Source in a note',
  copied: 'Only other trees',
  none: 'No source',
};

export const evidenceExplanations: Readonly<Record<Evidence, string>> = {
  cited: 'At least one record is attached as a real source citation.',
  noted: 'A source is written in a note, but not attached as a citation.',
  copied: 'The only citations point to other people’s family trees.',
  none: 'Nothing in this file says where the facts come from.',
};

export const evidenceLevels: readonly Evidence[] = ['cited', 'noted', 'copied', 'none'];
