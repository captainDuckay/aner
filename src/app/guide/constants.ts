import { TagDetails } from './models';
import { Tag } from './types';

export const guidePath = 'guide';

export const tagDetails: Readonly<Record<Tag, TagDetails>> = {
  beginners: {
    name: 'tags.beginners',
    title: 'tags.beginnersTitle',
    holds: 'tags.beginnersHold',
  },
  charts: { name: 'tags.charts', title: 'tags.chartsTitle', holds: 'tags.chartsHold' },
  'church-books': {
    name: 'tags.churchBooks',
    title: 'tags.churchBooksTitle',
    holds: 'tags.churchBooksHold',
  },
  denmark: { name: 'tags.denmark', title: 'tags.denmarkTitle', holds: 'tags.denmarkHolds' },
  gedcom: { name: 'tags.gedcom', title: 'tags.gedcomTitle', holds: 'tags.gedcomHolds' },
  history: { name: 'tags.history', title: 'tags.historyTitle', holds: 'tags.historyHolds' },
  myheritage: {
    name: 'tags.myheritage',
    title: 'tags.myheritageTitle',
    holds: 'tags.myheritageHolds',
  },
  pdf: { name: 'tags.pdf', title: 'tags.pdfTitle', holds: 'tags.pdfHolds' },
  printing: { name: 'tags.printing', title: 'tags.printingTitle', holds: 'tags.printingHolds' },
  privacy: { name: 'tags.privacy', title: 'tags.privacyTitle', holds: 'tags.privacyHolds' },
  sources: { name: 'tags.sources', title: 'tags.sourcesTitle', holds: 'tags.sourcesHold' },
};

export const allTags = Object.keys(tagDetails) as readonly Tag[];
