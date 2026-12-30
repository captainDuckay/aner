import { FamilyTree, Person } from '../family-tree/models';

export interface PersonPagesInput {
  readonly tree: FamilyTree;
  readonly title: string;
  readonly thumbnails: Readonly<Record<string, string>>;
}

export interface TextFile {
  readonly path: string;
  readonly text: string;
}

export interface Page {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly picture: string | undefined;
  readonly facts: object | undefined;
  readonly body: string;
}

export interface Relatives {
  readonly label: string;
  readonly people: readonly Person[];
}
