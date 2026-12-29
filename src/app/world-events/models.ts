import { EventId } from './types';

export interface WorldEvent {
  readonly id: EventId;
  readonly item: string;
  readonly from: number;
  readonly to?: number;
  readonly countries?: string;
  readonly exceptIn?: string;
}
