import { TranslationKey } from '../language/types';

export interface Site {
  readonly name: string;
  readonly url: string;
  readonly holds: TranslationKey;
}

export interface SitesInCountry {
  readonly country: TranslationKey;
  readonly code?: string;
  readonly sites: readonly Site[];
}
