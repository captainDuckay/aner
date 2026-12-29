import { Language, TranslationKey } from '../language/types';
import { PhotoSource } from '../photo-archive/models';
import { TreeContent } from '../tree-archive/models';
import { ChartKind } from '../tree-layout/types';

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

export interface Example {
  readonly fileNames: Readonly<Record<Language, string>>;
  readonly title: TranslationKey;
  readonly about: TranslationKey;
  readonly view: ChartKind;
  // A large family is made on the device. That takes less time than to fetch it.
  readonly isMadeHere: boolean;
}
