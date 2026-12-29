import { Person, Search } from '../family-tree/models';

export interface PersonSearch {
  readonly person: Person;
  readonly search: Search;
}
