import { Language } from '../language/types';
import { Example } from './models';
import { ExampleName } from './types';

export const exampleNames: Readonly<Record<Language, string>> = {
  en: 'linden-family.ged',
  da: 'familien-linden.ged',
};

export const examples: Readonly<Record<ExampleName, Example>> = {
  linden: {
    fileNames: exampleNames,
    title: 'treeImport.exampleLindenFamily',
    about: 'openChoices.aboutLinden',
    view: 'ancestors',
    isMadeHere: false,
  },
  ravnsmark: {
    fileNames: { en: 'ravnsmark-family.ged', da: 'familien-ravnsmark.ged' },
    title: 'treeImport.exampleRavnsmarkFamily',
    about: 'openChoices.aboutRavnsmark',
    view: 'ancestors',
    isMadeHere: true,
  },
  skywalker: {
    fileNames: { en: 'skywalker-family.ged', da: 'familien-skywalker.ged' },
    title: 'treeImport.exampleSkywalkerFamily',
    about: 'openChoices.aboutSkywalker',
    view: 'hourglass',
    isMadeHere: false,
  },
};

export const zipSignature = 'PK';
