import { KeptItem } from './models';

export const keptInBrowser: readonly KeptItem[] = [
  { what: 'privacy.treesAndPhotos', why: 'privacy.goOnWhereYouStopped' },
  { what: 'privacy.choices', why: 'privacy.chooseOnce' },
  { what: 'privacy.hasTrees', why: 'privacy.showTreesAtOnce' },
  { what: 'privacy.websiteToPublish', why: 'privacy.lookBeforeYouPublish' },
  { what: 'privacy.copyOfSite', why: 'privacy.worksOffline' },
];

export const processorLinks = {
  link: 'https://www.cloudflare.com/cloudflare-customer-dpa/',
  link2: 'https://www.cloudflare.com/privacypolicy/',
};
export const authorityUrl = 'https://www.datatilsynet.dk/';
