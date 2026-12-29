import type { FamilyTreeTemplate } from './models';

export const templates: readonly FamilyTreeTemplate[] = [
  {
    name: 'ancestors4',
    title: 'familyTreeTemplate.ancestorChart4Generations',
    use: 'familyTreeTemplate.roomForPlaces',
    isUpright: false,
    files: { en: 'ancestor-chart-4-generations', da: 'anetavle-4-generationer' },
  },
  {
    name: 'ancestors5',
    title: 'familyTreeTemplate.ancestorChart5Generations',
    use: 'familyTreeTemplate.asFarBackAsOneSheetGoes',
    isUpright: false,
    files: { en: 'ancestor-chart-5-generations', da: 'anetavle-5-generationer' },
  },
  {
    name: 'fan',
    title: 'familyTreeTemplate.fanChart5Generations',
    use: 'familyTreeTemplate.oneToHangUp',
    isUpright: false,
    files: { en: 'fan-chart-5-generations', da: 'anevifte-5-generationer' },
  },
  {
    name: 'family',
    title: 'familyTreeTemplate.familyGroupSheet',
    use: 'familyTreeTemplate.oneCoupleAndTheirChildren',
    isUpright: true,
    files: { en: 'family-group-sheet', da: 'familieskema' },
  },
];
