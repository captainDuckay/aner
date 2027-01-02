import { GuideSection } from './models';

export const sections: readonly GuideSection[] = [
  {
    anchor: 'get-started',
    name: 'guide.getStarted',
    holds: 'guide.getStartedHolds',
    line: 'ff',
    articles: [
      {
        path: 'how-to-start-a-family-tree',
        load: () =>
          import('../beginners-guide/beginners-guide').then(({ BeginnersGuide }) => BeginnersGuide),
        name: 'guide.startATree',
        title: 'reading.howToStartYourFamilyTree',
        description: 'reading.sixStepsForBeginners',
        tags: ['beginners', 'sources'],
        updated: '2026-12-29',
      },
      {
        path: 'gedcom-viewer',
        load: () =>
          import('../gedcom-viewer/gedcom-viewer').then(({ GedcomViewer }) => GedcomViewer),
        name: 'guide.openAFile',
        title: 'reading.gedcomViewerOpenGedFile',
        description: 'reading.openGedcomFileInYour',
        tags: ['beginners', 'gedcom', 'privacy'],
        updated: '2026-12-31',
      },
      {
        path: 'move-your-tree',
        load: () =>
          import('../move-your-tree/move-your-tree').then(({ MoveYourTree }) => MoveYourTree),
        name: 'guide.moveATree',
        title: 'reading.exportYourFamilyTreeFrom',
        description: 'reading.howToGetYourFamily',
        tags: ['gedcom', 'myheritage'],
        updated: '2026-12-31',
      },
    ],
  },
  {
    anchor: 'views',
    name: 'guide.views',
    holds: 'guide.viewsHold',
    line: 'fm',
    articles: [
      {
        path: 'what-was-it-like-back-then',
        load: () => import('../back-then/back-then').then(({ BackThen }) => BackThen),
        name: 'guide.backThen',
        title: 'backThen.title',
        description: 'reading.whatPlacesWereLike',
        tags: ['history', 'denmark'],
        updated: '2026-12-29',
      },
    ],
  },
  {
    anchor: 'sources-and-proof',
    name: 'guide.sourcesAndProof',
    holds: 'guide.sourcesAndProofHold',
    line: 'mf',
    articles: [
      {
        path: 'keep-a-source-copy',
        load: () =>
          import('../keep-a-source-copy/keep-a-source-copy').then(
            ({ KeepASourceCopy }) => KeepASourceCopy,
          ),
        name: 'guide.keepACopy',
        title: 'keepASourceCopy.title',
        description: 'keepASourceCopy.description',
        tags: ['sources', 'church-books', 'pdf'],
        updated: '2027-01-01',
      },
      {
        path: 'highlight-a-source',
        load: () =>
          import('../highlight-a-source/highlight-a-source').then(
            ({ HighlightASource }) => HighlightASource,
          ),
        name: 'guide.highlightALine',
        title: 'reading.highlightTheLine',
        description: 'reading.howToHighlightALine',
        tags: ['sources', 'church-books', 'pdf'],
        updated: '2027-01-01',
      },
      {
        path: 'highlighter-for-old-books',
        load: () =>
          import('../highlighter-for-old-books/highlighter-for-old-books').then(
            ({ HighlighterForOldBooks }) => HighlighterForOldBooks,
          ),
        name: 'highlighterForOldBooks.heading',
        title: 'reading.aHighlighterForOldBooks',
        description: 'reading.howToMarkOldHandwriting',
        tags: ['sources', 'church-books'],
        updated: '2027-01-01',
      },
      {
        path: 'all-your-sources',
        load: () =>
          import('../all-your-sources/all-your-sources').then(
            ({ AllYourSources }) => AllYourSources,
          ),
        name: 'guide.allSources',
        title: 'allYourSources.title',
        description: 'allYourSources.description',
        tags: ['sources'],
        updated: '2027-01-01',
      },
    ],
  },
  {
    anchor: 'research',
    name: 'guide.research',
    holds: 'guide.researchHolds',
    line: 'mf',
    articles: [
      {
        path: 'free-archives',
        load: () =>
          import('../free-archives/free-archives').then(({ FreeArchives }) => FreeArchives),
        name: 'guide.freeArchives',
        title: 'reading.freeGenealogyArchivesCountryBy',
        description: 'reading.whereToFindChurchBooks',
        tags: ['beginners', 'sources', 'church-books', 'denmark'],
        updated: '2026-12-29',
      },
      {
        path: 'nordic-surnames',
        load: () =>
          import('../nordic-surnames/nordic-surnames').then(({ NordicSurnames }) => NordicSurnames),
        name: 'guide.surnames',
        title: 'reading.danishAndNordicSurnames',
        description: 'reading.howPatronymicsWorked',
        tags: ['denmark', 'history'],
        updated: '2026-12-29',
      },
      {
        path: 'cousin-chart',
        load: () => import('../cousin-chart/cousin-chart').then(({ CousinChart }) => CousinChart),
        name: 'guide.cousins',
        title: 'reading.cousinChart',
        description: 'reading.whatIsASecondCousin',
        tags: ['charts', 'printing'],
        updated: '2026-12-29',
      },
    ],
  },
  {
    anchor: 'print-and-share',
    name: 'guide.printAndShare',
    holds: 'guide.printAndShareHolds',
    line: 'fm',
    articles: [
      {
        path: 'print-family-tree',
        load: () =>
          import('../print-family-tree/print-family-tree').then(
            ({ PrintFamilyTree }) => PrintFamilyTree,
          ),
        name: 'guide.print',
        title: 'reading.howToPrintFamilyTree',
        description: 'reading.howLargeThePaperMustBe',
        tags: ['charts', 'printing'],
        updated: '2026-12-31',
      },
      {
        path: 'family-tree-template',
        load: () =>
          import('../family-tree-template/family-tree-template').then(
            ({ FamilyTreeTemplate }) => FamilyTreeTemplate,
          ),
        name: 'guide.templates',
        title: 'reading.familyTreeTemplatesPdf',
        description: 'reading.blankAncestorChartsFor',
        tags: ['beginners', 'charts', 'printing', 'pdf'],
        updated: '2026-12-29',
      },
      {
        path: 'publish-your-tree',
        load: () =>
          import('../publish-your-tree/publish-your-tree').then(
            ({ PublishYourTree }) => PublishYourTree,
          ),
        name: 'guide.publish',
        title: 'reading.publishYourFamilyTree',
        description: 'reading.howToPublishYourTree',
        tags: ['gedcom', 'privacy'],
        updated: '2026-12-31',
      },
    ],
  },
  {
    anchor: 'about-aner',
    name: 'guide.aboutAner',
    holds: 'guide.aboutAnerHolds',
    line: 'mm',
    articles: [
      {
        path: 'why-i-made-aner',
        load: () =>
          import('../why-i-made-aner/why-i-made-aner').then(({ WhyIMadeAner }) => WhyIMadeAner),
        name: 'guide.whyAner',
        title: 'reading.whyIMadeAner',
        description: 'reading.whyAnerIsFree',
        tags: ['myheritage', 'privacy'],
        updated: '2027-01-01',
      },
      {
        path: 'myheritage-alternative',
        load: () =>
          import('../myheritage-alternative/myheritage-alternative').then(
            ({ MyheritageAlternative }) => MyheritageAlternative,
          ),
        name: 'guide.anerOrMyheritage',
        title: 'common.freeAlternativeToMyheritageFor',
        description: 'reading.anerIsFreeOpenSource',
        tags: ['myheritage', 'privacy'],
        updated: '2026-12-29',
      },
      {
        path: 'smaller-backups',
        load: () =>
          import('../smaller-backups/smaller-backups').then(({ SmallerBackups }) => SmallerBackups),
        name: 'guide.smallerBackups',
        title: 'reading.smallerBackupsTitle',
        description: 'reading.smallerBackupsDescription',
        tags: ['gedcom', 'sources', 'pdf', 'privacy'],
        updated: '2027-01-02',
      },
    ],
  },
];
