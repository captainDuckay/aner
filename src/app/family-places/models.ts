import { Era } from '../dates/types';
import { LifeEvent, Person } from '../family-tree/models';
import { FamilyLine } from '../kinship/types';
import { Point } from '../pan-zoom/models';

export interface FamilyMember {
  readonly person: Person;
  readonly line: FamilyLine | undefined;
}

export interface PlaceMoment {
  readonly event: LifeEvent;
  readonly people: readonly Person[];
}

export interface FamilyPlace {
  readonly key: string;
  readonly name: string;
  readonly point: Point | undefined;
  readonly country: string | undefined;
  readonly isRegion: boolean;
  readonly moments: readonly PlaceMoment[];
  readonly personIds: ReadonlySet<string>;
  readonly line: FamilyLine | undefined;
  readonly era: Era;
  readonly firstYear: number | undefined;
  readonly lastYear: number | undefined;
}
