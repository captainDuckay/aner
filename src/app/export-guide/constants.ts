import { ExportGuideText } from './models';

export const exportGuides: readonly ExportGuideText[] = [
  {
    service: 'MyHeritage',
    anchor: 'myheritage',
    steps: [
      'Open the menu Family tree and choose Manage trees.',
      'Find your tree and choose Export to GEDCOM.',
      'Choose Begin the export, and wait for the download link. It also comes by email.',
    ],
    remark:
      'Photos are only included as links, and the links may stop working later. Download your albums too, and Aner can put the photos back on the right people.',
  },
  {
    service: 'Ancestry',
    anchor: 'ancestry',
    steps: [
      'Open your tree and go to Tree settings.',
      'Under Manage your tree, choose Export tree, and wait until it is ready.',
      'Choose Download your GEDCOM file.',
    ],
    remark:
      'Only the owner of the tree can do this, and it works without a membership. Photos and record images are not included.',
  },
  {
    service: 'Geni',
    anchor: 'geni',
    steps: [
      'Open the menu Family and choose Share your tree.',
      'Choose GEDCOM Export.',
      'Choose blood relatives, ancestors, descendants or the whole forest, and then Export GEDCOM file.',
    ],
    remark:
      'Geni is one shared tree. The file holds at most four times as many people as you have added yourself, and at most 5,000 without a paid account.',
  },
  {
    service: 'Findmypast',
    anchor: 'findmypast',
    steps: [
      'Open Family tree and choose View all trees.',
      'Find the export icon at the right of the tree, between the settings and the bin.',
      'Choose Download tree when the file is ready.',
    ],
    remark: '',
  },
  {
    service: 'A program on your computer',
    anchor: 'program',
    steps: ['Look in the File menu for Export, and choose GEDCOM.'],
    remark: 'If it asks for a character set, choose UTF-8.',
  },
];
