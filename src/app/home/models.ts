import { StoredTree } from '../tree-archive/models';

export interface HomeState {
  readonly trees: readonly StoredTree[];
  readonly isLeaving: boolean;
}
