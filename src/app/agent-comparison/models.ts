import { Comparison, PersonDifferences } from '../comparison/models';

export interface OpenComparison {
  readonly title: string;
  readonly comparison: Comparison;
  // Without the differences where the person or the agent has chosen to keep what is here.
  readonly details: readonly PersonDifferences[];
}
