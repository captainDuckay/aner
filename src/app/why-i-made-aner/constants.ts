import { EssayPart } from '../essay-part/models';
import { TranslationKey } from '../language/types';

export const opening: readonly TranslationKey[] = [
  'whyIMadeAner.letAnAiLoose',
  'whyIMadeAner.startedBuilding',
];

export const parts: readonly EssayPart[] = [
  {
    number: '01',
    layout: 'split',
    accent: 'ff',
    heading: 'whyIMadeAner.openSourceAndCraft',
    scene: 'craft',
    paragraphs: [
      'whyIMadeAner.creativePlayground',
      'whyIMadeAner.joyFromHelping',
      'whyIMadeAner.onePersonWithAnIdea',
    ],
  },
  {
    number: '02',
    layout: 'flipped',
    accent: 'fm',
    heading: 'whyIMadeAner.motivateDontEnforce',
    scene: 'motivate',
    paragraphs: ['whyIMadeAner.myMotto', 'whyIMadeAner.theOpposite'],
  },
  {
    number: '03',
    layout: 'sanctuary',
    accent: 'mf',
    heading: 'whyIMadeAner.simpleAndPrivate',
    scene: 'sanctuary',
    paragraphs: ['whyIMadeAner.simplestRoute', 'whyIMadeAner.asAEuropean'],
  },
];

export const closing: EssayPart = {
  number: '04',
  layout: 'manifesto',
  accent: 'mm',
  heading: 'whyIMadeAner.whatItCosts',
  paragraphs: ['whyIMadeAner.noProfit', 'whyIMadeAner.notSilent'],
};
