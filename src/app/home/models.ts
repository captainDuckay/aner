import { SavedTree } from '../tree-archive/models';

export interface HomeState {
  readonly trees: readonly SavedTree[];
  readonly isLeaving: boolean;
}
