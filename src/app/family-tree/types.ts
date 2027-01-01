export type Sex = 'male' | 'female' | 'unknown';

export type ParentKind = 'birth' | 'adopted' | 'foster' | 'step';

export type Doubt = 'uncertain' | 'disproved';

export type AssociateRole = 'godparent' | 'witness' | 'friend' | 'neighbour';

export type NameKind =
  | 'birth'
  | 'maiden'
  | 'married'
  | 'immigrant'
  | 'professional'
  | 'aka'
  | 'other';

export type Evidence = 'cited' | 'noted' | 'otherTrees' | 'none';
