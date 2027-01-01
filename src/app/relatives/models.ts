import { ParentKinds, Person } from '../family-tree/models';
import { RecordChange } from '../tree-editing/types';

export interface Bond {
  readonly familyId: string;
  readonly childId: string;
  readonly slot: keyof ParentKinds;
  readonly kinds: Partial<ParentKinds>;
}

export interface Relative {
  readonly key: string;
  readonly person: Person;
  readonly role: string;
  readonly bond: Bond | undefined;
  readonly detach: RecordChange | undefined;
}

export interface RelativeGroup {
  readonly key: string;
  readonly title: string;
  readonly otherParentFamilyId?: string;
  readonly parentFamilyId?: string;
  readonly people: readonly Relative[];
}
