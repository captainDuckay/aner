import { Language } from '../language/types';
import { danish } from './danish';
import { english } from './english';
import { KinshipWords } from './models';

export const kinshipWordsIn: Readonly<Record<Language, KinshipWords>> = {
  en: english,
  da: danish,
};
