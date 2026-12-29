import { Sex } from '../family-tree/types';

export interface Place {
  readonly name: string;
  readonly region: string;
  readonly country: 'denmark' | 'unitedStates';
}

export interface Day {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface Villager {
  readonly id: string;
  readonly given: string;
  readonly surname: string;
  readonly sex: Exclude<Sex, 'unknown'>;
  readonly born: Day;
  readonly birthPlace: number;
  readonly died: Day | undefined;
  readonly parents: Household | undefined;
  readonly isOfTheHouse: boolean;
  readonly weddingYear: number;
  readonly households: Household[];
  place: number;
  emigrated: Day | undefined;
  occupation: string | undefined;
}

export interface Household {
  readonly id: string;
  readonly father: Villager | undefined;
  readonly mother: Villager;
  readonly married: Day | undefined;
  readonly children: Villager[];
  divorced: Day | undefined;
}

export interface Village {
  readonly people: readonly Villager[];
  readonly households: readonly Household[];
}

export interface Words {
  readonly countries: Readonly<Record<Place['country'], string>>;
  readonly occupations: Readonly<Record<string, string>>;
  readonly churchBook: string;
  readonly civilRegister: string;
  readonly baptisms: string;
  readonly page: string;
  readonly introduction: string;
}
