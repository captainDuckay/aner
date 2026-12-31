import { FamilyLine } from '../kinship/types';
import { TranslationKey } from '../language/types';

export const sourceUrl = 'https://github.com/captainDuckay/aner';
export const reportUrl = `${sourceUrl}/issues/new/choose`;

export interface FooterPage {
  readonly address: string;
  readonly title: TranslationKey;
}

export interface FooterGroup {
  readonly line: FamilyLine;
  readonly heading: TranslationKey;
  readonly pages: readonly FooterPage[];
}

export const footerGroups: readonly FooterGroup[] = [
  {
    line: 'ff',
    heading: 'siteFooter.yourTree',
    pages: [
      { address: 'how-to-start-a-family-tree/', title: 'siteFooter.howToBegin' },
      { address: 'gedcom-viewer/', title: 'common.openGedcomFile' },
      { address: 'move-your-tree/', title: 'siteFooter.moveYourTree' },
    ],
  },
  {
    line: 'fm',
    heading: 'siteFooter.printAndShare',
    pages: [
      { address: 'family-tree-template/', title: 'siteFooter.blankChartsToPrint' },
      { address: 'print-family-tree/', title: 'siteFooter.printYourTree' },
      { address: 'publish-your-tree/', title: 'siteFooter.publishYourTree' },
    ],
  },
  {
    line: 'mf',
    heading: 'siteFooter.research',
    pages: [
      { address: 'cousin-chart/', title: 'siteFooter.cousinChart' },
      { address: 'nordic-surnames/', title: 'siteFooter.whatSurnamesTell' },
      { address: 'free-archives/', title: 'siteFooter.freeArchives' },
      { address: 'what-was-it-like-back-then/', title: 'siteFooter.whatItWasLike' },
    ],
  },
  {
    line: 'mm',
    heading: 'siteFooter.aboutAner',
    pages: [
      { address: 'myheritage-alternative/', title: 'siteFooter.anerOrMyheritage' },
      { address: 'why-i-made-aner/', title: 'siteFooter.whyIMadeAner' },
      { address: 'privacy/', title: 'siteFooter.privacy' },
    ],
  },
];
