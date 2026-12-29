import { CountryOfNames, NameInFamily } from './models';

export const namesInOneFamily: readonly NameInFamily[] = [
  { name: 'Peder Nielsen', reason: 'nordicSurnames.sonOfNiels' },
  { name: 'Jens Pedersen', reason: 'nordicSurnames.sonOfPeder' },
  { name: 'Niels Jensen', reason: 'nordicSurnames.sonOfJens' },
  { name: 'Karen Jensdatter', reason: 'nordicSurnames.daughterOfJens' },
];

export const countries: readonly CountryOfNames[] = [
  { name: 'nordicSurnames.denmark', change: 'nordicSurnames.fixedInDenmark' },
  { name: 'nordicSurnames.norway', change: 'nordicSurnames.fixedInNorway' },
  { name: 'nordicSurnames.sweden', change: 'nordicSurnames.fixedInSweden' },
  { name: 'nordicSurnames.finland', change: 'nordicSurnames.fixedInFinland' },
  { name: 'nordicSurnames.iceland', change: 'nordicSurnames.stillUsedInIceland' },
];
