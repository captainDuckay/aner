import { PublishedSite } from '../published-site/models';

export interface FinishedSiteInput {
  readonly site: PublishedSite;
  // Ends with a slash.
  readonly address: string | undefined;
  readonly page: string;
  readonly personPages: readonly string[];
}
