import { TranslationKey } from '../language/types';
import { ParentKinds, ParentLink } from './models';
import { AssociateRole, Doubt, Evidence, NameKind, ParentKind, Sex } from './types';

export const longestLikelyLifeYears = 110;

export const baptismTags: readonly string[] = ['CHR', 'BAPM'];
export const birthTags: readonly string[] = ['BIRT', ...baptismTags];
export const deathTags: readonly string[] = ['DEAT', 'BURI', 'CREM'];

export const eventLabels: Readonly<Record<string, TranslationKey>> = {
  ADOP: 'familyTree.adoption',
  ANUL: 'familyTree.annulment',
  BAPM: 'familyTree.baptism',
  BARM: 'familyTree.barMitzvah',
  BIRT: 'familyTree.birth',
  BLES: 'familyTree.blessing',
  BASM: 'familyTree.batMitzvah',
  BURI: 'familyTree.burial',
  CENS: 'familyTree.census',
  CHR: 'familyTree.baptism',
  CHRA: 'familyTree.adultBaptism',
  CONF: 'familyTree.confirmation',
  CREM: 'familyTree.cremation',
  DEAT: 'familyTree.death',
  DIV: 'familyTree.divorce',
  DIVF: 'familyTree.divorceFiled',
  DSCR: 'familyTree.description',
  EDUC: 'familyTree.education',
  EMIG: 'familyTree.emigration',
  ENGA: 'familyTree.engagement',
  EVEN: 'common.event',
  FACT: 'familyTree.fact',
  FCOM: 'familyTree.firstCommunion',
  GRAD: 'familyTree.graduation',
  IMMI: 'familyTree.immigration',
  MARB: 'familyTree.banns',
  MARC: 'familyTree.marriageContract',
  MARL: 'familyTree.marriageLicence',
  MARR: 'familyTree.marriage',
  MARS: 'familyTree.marriageSettlement',
  NATI: 'common.nationality',
  NATU: 'familyTree.naturalisation',
  NCHI: 'familyTree.numberOfChildren',
  OCCU: 'common.occupation',
  ORDN: 'familyTree.ordination',
  PROB: 'familyTree.probate',
  PROP: 'familyTree.property',
  RELI: 'common.religion',
  RESI: 'familyTree.residence',
  RETI: 'familyTree.retirement',
  TITL: 'common.title',
  WILL: 'familyTree.will',
  _MILT: 'familyTree.militaryService',
  _SEPR: 'familyTree.separation',
  'MYHERITAGE:REL_OTHER': 'familyTree.relationship',
  'MYHERITAGE:REL_PARTNERS': 'familyTree.partners',
  'MYHERITAGE:REL_UNKNOWN': 'familyTree.relationship',
};

// Each program writes the word in the language it was used in.
export const nameChangeWords: readonly string[] = [
  'name change',
  'change of name',
  'changed name',
  'navneændring',
  'navneforandring',
  'navneskift',
];

export const nameKindLabels: Readonly<Record<NameKind, TranslationKey>> = {
  birth: 'familyTree.nameAtBirth',
  maiden: 'familyTree.maidenName',
  married: 'familyTree.marriedName',
  immigrant: 'familyTree.nameAfterImmigration',
  professional: 'familyTree.professionalName',
  aka: 'familyTree.alsoKnownAs',
  other: 'familyTree.otherName',
};

export const evidenceLabels: Readonly<Record<Evidence, TranslationKey>> = {
  cited: 'familyTree.sourceCited',
  noted: 'familyTree.sourceInNote',
  otherTrees: 'familyTree.onlyOtherTrees',
  none: 'common.noSource',
};

export const evidenceExplanations: Readonly<Record<Evidence, TranslationKey>> = {
  cited: 'familyTree.atLeastOneRecordIs',
  noted: 'familyTree.sourceIsWrittenInNote',
  otherTrees: 'familyTree.onlyReferencesPointToOther',
  none: 'familyTree.nothingInThisFileSays',
};

export const evidenceLevels: readonly Evidence[] = ['cited', 'noted', 'otherTrees', 'none'];

export const bothByBirth: ParentKinds = { father: 'birth', mother: 'birth' };

export const doubts: readonly Doubt[] = ['uncertain', 'disproved'];

export const withoutDoubt: ParentLink = { doubt: undefined, note: '' };

// The words for the status of a child in a family, as version 5.5.1 writes them.
export const doubtWords: Readonly<Record<Doubt, string>> = {
  uncertain: 'challenged',
  disproved: 'disproven',
};

export const parentKinds: readonly ParentKind[] = ['birth', 'adopted', 'foster', 'step'];

// The words Family Tree Maker and Ancestry write under a child, one for each parent.
export const parentKindWords: Readonly<Record<string, ParentKind>> = {
  natural: 'birth',
  birth: 'birth',
  biological: 'birth',
  adopted: 'adopted',
  foster: 'foster',
  guardian: 'foster',
  step: 'step',
  stepchild: 'step',
};

export const parentRoles: Readonly<Record<ParentKind, Readonly<Record<Sex, TranslationKey>>>> = {
  birth: { male: 'common.father', female: 'common.mother', unknown: 'common.parent' },
  adopted: {
    male: 'familyTree.adoptiveFather',
    female: 'familyTree.adoptiveMother',
    unknown: 'familyTree.adoptiveParent',
  },
  foster: {
    male: 'familyTree.fosterFather',
    female: 'familyTree.fosterMother',
    unknown: 'familyTree.fosterParent',
  },
  step: {
    male: 'familyTree.stepfather',
    female: 'familyTree.stepmother',
    unknown: 'familyTree.stepParent',
  },
};

export const upbringings: Readonly<Record<Exclude<ParentKind, 'birth'>, TranslationKey>> = {
  adopted: 'familyTree.wasAdoptedBy',
  foster: 'familyTree.grewUpAsFosterChild',
  step: 'familyTree.grewUpAsStepchild',
};

// GEDCOM 7 has codes, and older files have whatever word the program or the person chose.
export const associateWords: Readonly<Record<string, AssociateRole>> = {
  godp: 'godparent',
  godparent: 'godparent',
  godfather: 'godparent',
  godmother: 'godparent',
  sponsor: 'godparent',
  fadder: 'godparent',
  witn: 'witness',
  witness: 'witness',
  vidne: 'witness',
  friend: 'friend',
  nghbr: 'neighbour',
  neighbour: 'neighbour',
  neighbor: 'neighbour',
};

export const associateLabels: Readonly<
  Record<AssociateRole, Readonly<Record<Sex, TranslationKey>>>
> = {
  godparent: {
    male: 'familyTree.godfather',
    female: 'familyTree.godmother',
    unknown: 'familyTree.godparent',
  },
  witness: {
    male: 'familyTree.witness',
    female: 'familyTree.witness',
    unknown: 'familyTree.witness',
  },
  friend: { male: 'familyTree.friend', female: 'familyTree.friend', unknown: 'familyTree.friend' },
  neighbour: {
    male: 'familyTree.neighbour',
    female: 'familyTree.neighbour',
    unknown: 'familyTree.neighbour',
  },
};

// The same tie, seen from the other end.
export const associateLabelsBack: Readonly<Record<AssociateRole, TranslationKey>> = {
  godparent: 'familyTree.godchild',
  witness: 'familyTree.wasWitnessFor',
  friend: 'familyTree.friend',
  neighbour: 'familyTree.neighbour',
};
