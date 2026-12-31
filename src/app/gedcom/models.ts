export interface GedcomRecord {
  readonly tag: string;
  readonly id: string | undefined;
  readonly value: string;
  readonly children: readonly GedcomRecord[];
}

export interface RecordPlace {
  readonly ownerId: string;
  readonly path: readonly number[];
}
