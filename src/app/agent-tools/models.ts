export interface FileTarget {
  readonly personId?: string;
  readonly eventId?: string;
  readonly citation?: number;
  readonly pageId?: string;
}

export interface TakenFacts {
  readonly branchIds?: readonly string[];
  readonly newPersonIds?: readonly string[];
  readonly differenceIds?: readonly string[];
  readonly everything?: 'newPeople' | 'newDetails';
}
