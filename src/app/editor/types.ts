import { Relation } from '../tree-editing/types';

export type EditorRequest =
  | { readonly kind: 'title' }
  | { readonly kind: 'person'; readonly personId: string }
  | {
      readonly kind: 'relative';
      readonly personId: string;
      readonly relation: Relation;
      readonly familyId?: string;
    }
  | {
      readonly kind: 'event';
      readonly personId: string;
      readonly ownerId: string;
      readonly index: number | undefined;
      readonly tag?: string;
    }
  | { readonly kind: 'merge'; readonly personId: string; readonly otherId?: string }
  | { readonly kind: 'search'; readonly personId: string; readonly index: number }
  | { readonly kind: 'source'; readonly sourceId: string }
  | { readonly kind: 'name'; readonly personId: string; readonly index: number | undefined }
  | { readonly kind: 'note'; readonly ownerId: string; readonly index: number };
