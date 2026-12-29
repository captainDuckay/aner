import { TranslationKey } from '../language/types';

export const sourceUrl = 'https://github.com/captainDuckay/aner';

export const readingPages: readonly { readonly address: string; readonly title: TranslationKey }[] =
  [
    { address: 'gedcom-viewer/', title: 'common.openGedcomFile' },
    { address: 'move-your-tree/', title: 'siteFooter.moveYourTree' },
    { address: 'family-tree-template/', title: 'siteFooter.blankChartsToPrint' },
    { address: 'free-archives/', title: 'siteFooter.freeArchives' },
    { address: 'myheritage-alternative/', title: 'siteFooter.anerOrMyheritage' },
  ];
