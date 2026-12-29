import { ExportGuideText } from './models';

export const exportGuides: readonly ExportGuideText[] = [
  {
    service: 'exportGuide.myheritage',
    anchor: 'myheritage',
    steps: [
      'exportGuide.openMenuFamilyTreeAnd',
      'exportGuide.findYourTreeAndChoose',
      'exportGuide.chooseBeginExportAndWait',
    ],
    remark: 'exportGuide.photosAreOnlyIncludedAs',
  },
  {
    service: 'exportGuide.ancestry',
    anchor: 'ancestry',
    steps: [
      'exportGuide.openYourTreeAndGo',
      'exportGuide.underManageYourTreeChoose',
      'exportGuide.chooseDownloadYourGedcomFile',
    ],
    remark: 'exportGuide.onlyOwnerOfTreeCan',
  },
  {
    service: 'exportGuide.geni',
    anchor: 'geni',
    steps: [
      'exportGuide.openMenuFamilyAndChoose',
      'exportGuide.chooseGedcomExport',
      'exportGuide.chooseBloodRelativesAncestorsDescendants',
    ],
    remark: 'exportGuide.geniIsOneSharedTree',
  },
  {
    service: 'exportGuide.findmypast',
    anchor: 'findmypast',
    steps: [
      'exportGuide.openFamilyTreeAndChoose',
      'exportGuide.findExportIconAtRight',
      'exportGuide.chooseDownloadTreeWhenFile',
    ],
  },
  {
    service: 'exportGuide.programOnYourComputer',
    anchor: 'program',
    steps: ['common.lookInFileMenuFor'],
    remark: 'exportGuide.ifItAsksForCharacter',
  },
];
