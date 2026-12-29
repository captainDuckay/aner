import { Era } from '../dates/types';
import { FamilyPlace } from '../family-places/models';
import { PlaceFinder } from '../gazetteer/models';
import { LifeMoment } from '../life-story/models';
import { HistoryFinder, PlaceFacts } from '../place-history/models';
import { WorldEvent } from '../world-events/models';

export interface YearSpan {
  readonly era?: Era;
  readonly from: number;
  readonly to: number;
}

export interface Chapter {
  readonly key: string;
  readonly place: FamilyPlace | undefined;
  readonly isReturn: boolean;
  readonly span: YearSpan | undefined;
  readonly gap: YearSpan | undefined;
  readonly moments: readonly LifeMoment[];
  readonly events: readonly WorldEvent[];
  readonly facts: PlaceFacts | undefined;
}

export interface PlaceSources {
  readonly finder: PlaceFinder;
  readonly history: HistoryFinder;
  readonly homeCountry: string | undefined;
  readonly thisYear: number;
}
