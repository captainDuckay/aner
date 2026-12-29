import { ParentKinds, Person } from '../family-tree/models';

export interface Bond {
  readonly childId: string;
  readonly slot: keyof ParentKinds;
  readonly kinds: Partial<ParentKinds>;
}

export interface Relative {
  readonly person: Person;
  readonly role: string;
  readonly familyId: string | undefined;
  readonly leaverId: string;
  readonly bond: Bond | undefined;
}

export interface RelativeGroup {
  readonly key: string;
  readonly title: string;
  readonly people: readonly Relative[];
}
