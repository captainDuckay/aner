import { Person } from '../family-tree/models';

export type FamilyLine = 'ff' | 'fm' | 'mf' | 'mm';

export type RelationFinder = (person: Person) => string;
