import { PhotoSource } from '../photo-archive/models';
import { TreeContent } from '../tree-archive/models';

export interface ImportProblem {
  readonly title: string;
  readonly advice: string;
}

export interface ReadTree {
  readonly content: TreeContent;
  readonly peopleCount: number;
  readonly hasStartPerson: boolean;
  readonly photos: readonly PhotoSource[];
}
