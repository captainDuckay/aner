import { readGedcom, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { readStartPersonId } from '../tree-editing/functions';
import { ImportProblem, ReadTree } from './models';

const zipSignature = 'PK';

const findImportProblem = (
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

export const describeTree = (records: GedcomRecords): ReadTree => ({
  content: { gedcom: writeGedcom(records), records },
  peopleCount: records.filter(({ tag }) => tag === 'INDI').length,
  hasStartPerson: readStartPersonId(records) !== undefined,
});

export const readTree = (fileName: string, data: ArrayBuffer): ReadTree | ImportProblem => {
  const records = readGedcom(data);
  return findImportProblem(fileName, data, records) ?? describeTree(records);
};
