import { ExportGuideText } from './models';

export const exportGuides: readonly ExportGuideText[] = [
  {
    service: 'MyHeritage',
    steps: [
      'Open the menu Family tree and choose Manage trees.',
      'Find your tree and choose Export to GEDCOM.',
      'Start the export and wait for the download link. It also comes by email.',
    ],
    remark:
      'Photos are only included as links, and the links may stop working later. Download the photos you care about too.',
  },
  {
    service: 'Ancestry',
    steps: [
      'Open your tree and go to Tree settings.',
      'Choose Export tree and wait until it is ready.',
      'Choose Download your GEDCOM file.',
    ],
    remark: 'Photos and record images are not included.',
  },
  {
    service: 'Geni',
    steps: ['Open the menu Family and choose Share your tree.', 'Choose GEDCOM Export.'],
    remark: 'Geni is one shared tree, so choose how far out from yourself the file should reach.',
  },
  {
    service: 'Findmypast',
    steps: ['Open your tree and choose the export icon beside it.', 'Choose Download tree.'],
    remark: '',
  },
  {
    service: 'A program on your computer',
    steps: ['Look in the File menu for Export, and choose GEDCOM.'],
    remark: 'If it asks for a character set, choose UTF-8.',
  },
];
