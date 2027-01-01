import { BackedUpTree } from '../backup/models';
import { Language, TranslationKey } from '../language/types';
import { PhotoSource } from '../photo-archive/models';
import { StoredTree, TreeContent } from '../tree-archive/models';

export interface ImportProblem {
  readonly title: string;
  readonly advice: string;
}

export interface ReadTree {
  readonly content: TreeContent;
  readonly peopleCount: number;
  readonly hasStartPerson: boolean;
  readonly photos: readonly PhotoSource[];
  // What a backup knows about the tree besides its records.
  readonly original?: BackedUpTree;
}

export interface TreeSource
  extends
    Pick<StoredTree, 'title' | 'fileName' | 'file'>,
    Partial<Pick<StoredTree, 'id' | 'createdAt' | 'changedAt' | 'photosChangedAt'>> {}

export interface ReadFile {
  readonly trees: readonly ReadTree[];
  readonly damagedTrees: readonly string[];
}

export interface Example {
  readonly fileNames: Readonly<Record<Language, string>>;
  readonly title: TranslationKey;
  readonly about: TranslationKey;
  readonly hasSeveralFamilies: boolean;
  // A large family is made on the device. That takes less time than to fetch it.
  readonly isMadeHere: boolean;
}
