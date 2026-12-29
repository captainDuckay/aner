import { readGedcom, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { giveMissingIds, readStartPersonId } from '../tree-editing/functions';
import { zipSignature } from './constants';
import { ImportProblem, ReadTree } from './models';

const findImportProblem = (fileName: string, records: GedcomRecords): ImportProblem | undefined => {
  if (records.some(({ tag }) => tag === 'INDI')) return undefined;
  return records.some(({ tag }) => tag === 'HEAD')
    ? {
        title: translate('treeImport.thereAreNoPeopleIn', { file: fileName }),
        advice: translate('treeImport.exportMayHaveStoppedHalfway'),
      }
    : {
        title: translate('treeImport.isNotGedcomFile', { file: fileName }),
        advice: translate('treeImport.familyTreeProgramsCanExport'),
      };
};

export const describeTree = (records: GedcomRecords): ReadTree => ({
  content: { gedcom: writeGedcom(records), records },
  peopleCount: records.filter(({ tag }) => tag === 'INDI').length,
  hasStartPerson: readStartPersonId(records) !== undefined,
  photos: [],
});

export const readTree = (fileName: string, data: ArrayBuffer): ReadTree | ImportProblem => {
  const records = giveMissingIds(readGedcom(data));
  return findImportProblem(fileName, records) ?? describeTree(records);
};

const readPackage = async (file: File): Promise<ReadTree | ImportProblem> => {
  const { unpackTree } = await import('../tree-package/functions');
  const unpacked = await unpackTree(file);
  if (!unpacked) {
    return {
      title: translate('treeImport.thereIsNoFamilyTree', { file: file.name }),
      advice: translate('treeImport.lookForFileThatEnds'),
    };
  }
  const read = readTree(file.name, unpacked.data);
  return 'advice' in read ? read : { ...read, photos: unpacked.photosFor(read.content.records) };
};

const isPacked = async (file: File): Promise<boolean> =>
  (await file.slice(0, 2).text()) === zipSignature;

export const readFile = async (file: File): Promise<ReadTree | ImportProblem> =>
  (await isPacked(file)) ? readPackage(file) : readTree(file.name, await file.arrayBuffer());
