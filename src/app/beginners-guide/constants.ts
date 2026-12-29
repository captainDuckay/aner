import { TranslationKey } from '../language/types';

export const questions: readonly TranslationKey[] = [
  'beginnersGuide.askAboutNames',
  'beginnersGuide.askAboutPlaces',
  'beginnersGuide.askAboutWork',
  'beginnersGuide.askAboutMoves',
  'beginnersGuide.askAboutPhotos',
];

export const recordKinds: readonly {
  readonly name: TranslationKey;
  readonly tells: TranslationKey;
}[] = [
  { name: 'beginnersGuide.baptism', tells: 'beginnersGuide.baptismTells' },
  { name: 'beginnersGuide.census', tells: 'beginnersGuide.censusTells' },
  { name: 'beginnersGuide.marriage', tells: 'beginnersGuide.marriageTells' },
  { name: 'beginnersGuide.burial', tells: 'beginnersGuide.burialTells' },
];

export const waysOn: readonly TranslationKey[] = [
  'beginnersGuide.surnamesChange',
  'beginnersGuide.tryOtherSpellings',
  'beginnersGuide.lookAtSiblings',
  'beginnersGuide.lookAtWitnesses',
  'beginnersGuide.lookNextDoor',
];
