import { TranslationKey } from '../language/types';
import { ParentKinds } from './models';
import { Evidence, ParentKind, Sex } from './types';

export const longestLikelyLifeYears = 110;

export const birthTags: readonly string[] = ['BIRT', 'CHR', 'BAPM'];
export const deathTags: readonly string[] = ['DEAT', 'BURI', 'CREM'];

export const eventLabels: Readonly<Record<string, TranslationKey>> = {
  ADOP: 'familyTree.adoption',
  ANUL: 'familyTree.annulment',
  BAPM: 'familyTree.baptism',
  BARM: 'familyTree.barMitzvah',
  BIRT: 'familyTree.birth',
  BLES: 'familyTree.blessing',
  BURI: 'familyTree.burial',
  CENS: 'familyTree.census',
  CHR: 'familyTree.baptism',
  CHRA: 'familyTree.adultBaptism',
  CONF: 'familyTree.confirmation',
  CREM: 'familyTree.cremation',
  DEAT: 'familyTree.death',
  DIV: 'familyTree.divorce',
  EDUC: 'familyTree.education',
  EMIG: 'familyTree.emigration',
  ENGA: 'familyTree.engagement',
  EVEN: 'common.event',
  FACT: 'familyTree.fact',
  GRAD: 'familyTree.graduation',
  IMMI: 'familyTree.immigration',
  MARB: 'familyTree.banns',
  MARL: 'familyTree.marriageLicence',
  MARR: 'familyTree.marriage',
  NATI: 'common.nationality',
  NATU: 'familyTree.naturalisation',
  OCCU: 'common.occupation',
  ORDN: 'familyTree.ordination',
  PROB: 'familyTree.probate',
  RELI: 'common.religion',
  RESI: 'familyTree.residence',
  RETI: 'familyTree.retirement',
  TITL: 'common.title',
  WILL: 'familyTree.will',
  'MYHERITAGE:REL_OTHER': 'familyTree.relationship',
  'MYHERITAGE:REL_PARTNERS': 'familyTree.partners',
  'MYHERITAGE:REL_UNKNOWN': 'familyTree.relationship',
};

export const evidenceLabels: Readonly<Record<Evidence, TranslationKey>> = {
  cited: 'familyTree.sourceCited',
  noted: 'familyTree.sourceInNote',
  copied: 'familyTree.onlyOtherTrees',
  none: 'common.noSource',
};

export const evidenceExplanations: Readonly<Record<Evidence, TranslationKey>> = {
  cited: 'familyTree.atLeastOneRecordIs',
  noted: 'familyTree.sourceIsWrittenInNote',
  copied: 'familyTree.onlyCitationsPointToOther',
  none: 'familyTree.nothingInThisFileSays',
};

export const evidenceLevels: readonly Evidence[] = ['cited', 'noted', 'copied', 'none'];

export const bothByBirth: ParentKinds = { father: 'birth', mother: 'birth' };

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
