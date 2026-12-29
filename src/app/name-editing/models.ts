import { NameKind } from '../family-tree/types';

export interface NameDraft {
  readonly givenName: string;
  readonly surname: string;
  readonly kind: NameKind | '';
  readonly customKind: string;
}
