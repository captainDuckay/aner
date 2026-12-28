import { GedcomRecords } from '../gedcom/types';
import { ImportProblem } from './models';

const zipSignature = 'PK';

export const findImportProblem = (
  fileName: string,
  data: ArrayBuffer,
  records: GedcomRecords,
): ImportProblem | undefined => {
  if (records.some(({ tag }) => tag === 'INDI')) return undefined;
  const signature = new TextDecoder('windows-1252').decode(data.slice(0, 2));
  if (signature === zipSignature) {
    return {
      title: `${fileName} is a packed file`,
      advice: 'Unpack it first, then open the .ged file inside.',
    };
  }
  return records.some(({ tag }) => tag === 'HEAD')
    ? {
        title: `There are no people in ${fileName}`,
        advice: 'The export may have stopped halfway. Try to export it again.',
      }
    : {
        title: `${fileName} is not a GEDCOM file`,
        advice: 'Family tree programs can export one. Look for “Export to GEDCOM”.',
      };
};
