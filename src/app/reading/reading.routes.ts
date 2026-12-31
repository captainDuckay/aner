import { Routes } from '@angular/router';
import { BackThen } from '../back-then/back-then';
import { BeginnersGuide } from '../beginners-guide/beginners-guide';
import { CousinChart } from '../cousin-chart/cousin-chart';
import { FamilyTreeTemplate } from '../family-tree-template/family-tree-template';
import { FreeArchives } from '../free-archives/free-archives';
import { GedcomViewer } from '../gedcom-viewer/gedcom-viewer';
import { MoveYourTree } from '../move-your-tree/move-your-tree';
import { MyheritageAlternative } from '../myheritage-alternative/myheritage-alternative';
import { NordicSurnames } from '../nordic-surnames/nordic-surnames';
import { NotFound } from '../not-found/not-found';
import { PrintFamilyTree } from '../print-family-tree/print-family-tree';
import { Privacy } from '../privacy/privacy';
import { PublishYourTree } from '../publish-your-tree/publish-your-tree';
import { WhyIMadeAner } from '../why-i-made-aner/why-i-made-aner';

export const readingRoutes: Routes = [
  {
    path: 'how-to-start-a-family-tree',
    component: BeginnersGuide,
    title: 'reading.howToStartYourFamilyTree',
    data: {
      description: 'reading.sixStepsForBeginners',
    },
  },
  {
    path: 'gedcom-viewer',
    component: GedcomViewer,
    title: 'reading.gedcomViewerOpenGedFile',
    data: {
      description: 'reading.openGedcomFileInYour',
    },
  },
  {
    path: 'move-your-tree',
    component: MoveYourTree,
    title: 'reading.exportYourFamilyTreeFrom',
    data: {
      description: 'reading.howToGetYourFamily',
    },
  },
  {
    path: 'family-tree-template',
    component: FamilyTreeTemplate,
    title: 'reading.familyTreeTemplatesPdf',
    data: {
      description: 'reading.blankAncestorChartsFor',
    },
  },
  {
    path: 'print-family-tree',
    component: PrintFamilyTree,
    title: 'reading.howToPrintFamilyTree',
    data: {
      description: 'reading.howLargeThePaperMustBe',
    },
  },
  {
    path: 'publish-your-tree',
    component: PublishYourTree,
    title: 'reading.publishYourFamilyTree',
    data: {
      description: 'reading.howToPublishYourTree',
    },
  },
  {
    path: 'cousin-chart',
    component: CousinChart,
    title: 'reading.cousinChart',
    data: {
      description: 'reading.whatIsASecondCousin',
    },
  },
  {
    path: 'nordic-surnames',
    component: NordicSurnames,
    title: 'reading.danishAndNordicSurnames',
    data: {
      description: 'reading.howPatronymicsWorked',
    },
  },
  {
    path: 'free-archives',
    component: FreeArchives,
    title: 'reading.freeGenealogyArchivesCountryBy',
    data: {
      description: 'reading.whereToFindChurchBooks',
    },
  },
  {
    path: 'what-was-it-like-back-then',
    component: BackThen,
    title: 'backThen.title',
    data: {
      description: 'reading.whatPlacesWereLike',
    },
  },
  {
    path: 'myheritage-alternative',
    component: MyheritageAlternative,
    title: 'common.freeAlternativeToMyheritageFor',
    data: {
      description: 'reading.anerIsFreeOpenSource',
    },
  },
  {
    path: 'why-i-made-aner',
    component: WhyIMadeAner,
    title: 'reading.whyIMadeAner',
    data: {
      description: 'reading.whyAnerIsFree',
    },
  },
  {
    path: 'privacy',
    component: Privacy,
    title: 'privacy.title',
    data: {
      description: 'reading.whatAnerKeeps',
    },
  },
  {
    path: '404',
    component: NotFound,
    title: 'common.thisPageDoesNotExist',
    data: { isUnlisted: true },
  },
];
