import { BackThen } from '../back-then/back-then';
import { BeginnersGuide } from '../beginners-guide/beginners-guide';
import { CousinChart } from '../cousin-chart/cousin-chart';
import { FamilyTreeTemplate } from '../family-tree-template/family-tree-template';
import { FreeArchives } from '../free-archives/free-archives';
import { GedcomViewer } from '../gedcom-viewer/gedcom-viewer';
import { HighlightASource } from '../highlight-a-source/highlight-a-source';
import { HighlighterForOldBooks } from '../highlighter-for-old-books/highlighter-for-old-books';
import { MoveYourTree } from '../move-your-tree/move-your-tree';
import { MyheritageAlternative } from '../myheritage-alternative/myheritage-alternative';
import { NordicSurnames } from '../nordic-surnames/nordic-surnames';
import { PrintFamilyTree } from '../print-family-tree/print-family-tree';
import { PublishYourTree } from '../publish-your-tree/publish-your-tree';
import { WhyIMadeAner } from '../why-i-made-aner/why-i-made-aner';
import { Post } from './models';

// The newest first, which is the order the blog shows them in.
export const posts: readonly Post[] = [
  {
    path: 'highlighter-for-old-books',
    component: HighlighterForOldBooks,
    title: 'reading.aHighlighterForOldBooks',
    description: 'reading.howToMarkOldHandwriting',
    topic: 'mf',
    published: '2027-01-01',
  },
  {
    path: 'highlight-a-source',
    component: HighlightASource,
    title: 'reading.highlightTheLine',
    description: 'reading.howToHighlightALine',
    topic: 'mf',
    published: '2027-01-01',
  },
  {
    path: 'why-i-made-aner',
    component: WhyIMadeAner,
    title: 'reading.whyIMadeAner',
    description: 'reading.whyAnerIsFree',
    topic: 'mm',
    published: '2026-12-31',
  },
  {
    path: 'publish-your-tree',
    component: PublishYourTree,
    title: 'reading.publishYourFamilyTree',
    description: 'reading.howToPublishYourTree',
    topic: 'fm',
    published: '2026-12-30',
  },
  {
    path: 'how-to-start-a-family-tree',
    component: BeginnersGuide,
    title: 'reading.howToStartYourFamilyTree',
    description: 'reading.sixStepsForBeginners',
    topic: 'ff',
    published: '2026-12-29',
  },
  {
    path: 'what-was-it-like-back-then',
    component: BackThen,
    title: 'backThen.title',
    description: 'reading.whatPlacesWereLike',
    topic: 'mf',
    published: '2026-12-29',
  },
  {
    path: 'nordic-surnames',
    component: NordicSurnames,
    title: 'reading.danishAndNordicSurnames',
    description: 'reading.howPatronymicsWorked',
    topic: 'mf',
    published: '2026-12-29',
  },
  {
    path: 'print-family-tree',
    component: PrintFamilyTree,
    title: 'reading.howToPrintFamilyTree',
    description: 'reading.howLargeThePaperMustBe',
    topic: 'fm',
    published: '2026-12-29',
  },
  {
    path: 'cousin-chart',
    component: CousinChart,
    title: 'reading.cousinChart',
    description: 'reading.whatIsASecondCousin',
    topic: 'mf',
    published: '2026-12-29',
  },
  {
    path: 'family-tree-template',
    component: FamilyTreeTemplate,
    title: 'reading.familyTreeTemplatesPdf',
    description: 'reading.blankAncestorChartsFor',
    topic: 'fm',
    published: '2026-12-29',
  },
  {
    path: 'free-archives',
    component: FreeArchives,
    title: 'reading.freeGenealogyArchivesCountryBy',
    description: 'reading.whereToFindChurchBooks',
    topic: 'mf',
    published: '2026-12-29',
  },
  {
    path: 'move-your-tree',
    component: MoveYourTree,
    title: 'reading.exportYourFamilyTreeFrom',
    description: 'reading.howToGetYourFamily',
    topic: 'ff',
    published: '2026-12-29',
  },
  {
    path: 'gedcom-viewer',
    component: GedcomViewer,
    title: 'reading.gedcomViewerOpenGedFile',
    description: 'reading.openGedcomFileInYour',
    topic: 'ff',
    published: '2026-12-29',
  },
  {
    path: 'myheritage-alternative',
    component: MyheritageAlternative,
    title: 'common.freeAlternativeToMyheritageFor',
    description: 'reading.anerIsFreeOpenSource',
    topic: 'mm',
    published: '2026-12-29',
  },
];
