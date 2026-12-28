import { MyIdByTheirId } from './types';

export interface FamilyPairs {
  readonly families: MyIdByTheirId;
  readonly disagreeingFamilies: MyIdByTheirId;
}

export interface TreePairs extends FamilyPairs {
  readonly people: MyIdByTheirId;
}
