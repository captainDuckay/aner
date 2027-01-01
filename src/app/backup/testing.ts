import { parseRecords } from '../gedcom/functions';
import { checksumOf } from '../zip/functions';
import { TreeToBackUp } from './models';

const photoOf = async (file: string, text: string, type = 'image/jpeg') => {
  const content = new Blob([text], { type });
  return { file, content, checksum: await checksumOf(content) };
};

const older = `0 HEAD
1 SOUR OTHERPROGRAM
1 GEDC
2 VERS 5.5.1
1 CHAR UTF-8
1 _ROOT @I1@
0 @I1@ INDI
1 NAME Åse /Berg/
1 _ANERADDED 1 JAN 2027
1 BIRT
2 DATE 4 JUN 1988
2 SOUR @S1@
3 PAGE Entry 7
3 OBJE
4 FILE documents/birth-åse.pdf
4 FORM pdf
1 OBJE
2 FILE C:\\Billeder\\Åse 1.jpg
1 OBJE
2 FILE https://example.com/photos/1.jpg?size=large
1 FAMC @F1@
2 STAT disproven
2 NOTE The ages do not fit
1 _COLOUR green
0 @I2@ INDI
1 NAME Emil /Berg/
1 FAMS @F1@
0 @F1@ FAM
1 HUSB @I2@
1 CHIL @I1@
0 @S1@ SOUR
1 TITL Church book of Berg
0 TRLR`;

const modern = `0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Nora /Strand/
2 TYPE OTHER
3 PHRASE Farm name
1 BIRT
2 DATE
3 PHRASE at harvest
0 TRLR`;

// The files in released/ hold exactly these trees, so add another one rather than change them.
export const inventedTrees = async (): Promise<readonly [TreeToBackUp, TreeToBackUp]> => [
  {
    entry: {
      id: '0a1b2c3d',
      title: 'Familien Berg: mors side?',
      fileName: 'berg.ged',
      peopleCount: 2,
      createdAt: Date.UTC(2026, 5, 1, 8, 30, 0, 123),
      changedAt: Date.UTC(2026, 11, 24, 18, 0, 0, 456),
      keptAt: 0,
      photosChangedAt: Date.UTC(2026, 11, 23, 10),
      file: undefined,
    },
    records: parseRecords(older),
    photos: [
      await photoOf('documents/birth-åse.pdf', 'a page', 'application/pdf'),
      await photoOf('C:\\Billeder\\Åse 1.jpg', 'a face'),
      await photoOf('https://example.com/photos/1.jpg?size=large', 'a house'),
      await photoOf('photos/removed.jpg', 'taken out of the tree'),
    ],
  },
  {
    entry: {
      id: 'strand',
      title: 'Strand',
      fileName: '',
      peopleCount: 1,
      createdAt: Date.UTC(2026, 6, 1),
      changedAt: Date.UTC(2026, 6, 2),
      keptAt: 0,
      file: undefined,
    },
    records: parseRecords(modern),
    photos: [],
  },
];
