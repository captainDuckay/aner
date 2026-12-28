import { readGedcom, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { readStartPersonId } from '../tree-editing/functions';
import { zipSignature } from './constants';
import { ImportProblem, ReadTree } from './models';

const findImportProblem = (fileName: string, records: GedcomRecords): ImportProblem | undefined => {
  if (records.some(({ tag }) => tag === 'INDI')) return undefined;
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
  photos: [],
});

export const readTree = (fileName: string, data: ArrayBuffer): ReadTree | ImportProblem => {
  const records = readGedcom(data);
  return findImportProblem(fileName, records) ?? describeTree(records);
};

const readPackage = async (file: File): Promise<ReadTree | ImportProblem> => {
  const { unpackTree } = await import('../tree-package/functions');
  const unpacked = await unpackTree(file);
  if (!unpacked) {
    return {
      title: `There is no family tree in ${file.name}`,
      advice: 'Look for a file that ends in .ged, or export the tree again.',
    };
  }
  const read = readTree(file.name, unpacked.data);
  return 'advice' in read ? read : { ...read, photos: unpacked.photosFor(read.content.records) };
};

const isPacked = async (file: File): Promise<boolean> =>
  (await file.slice(0, 2).text()) === zipSignature;

export const readFile = async (file: File): Promise<ReadTree | ImportProblem> =>
  (await isPacked(file)) ? readPackage(file) : readTree(file.name, await file.arrayBuffer());
