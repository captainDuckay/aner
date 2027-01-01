import { BackedUpTree } from '../backup/models';
import { BackupProblemKind } from '../backup/types';
import { parseRecords, readGedcom, writeGedcom } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { isBackupName } from '../tree-archive/functions';
import { giveMissingIds, readStartPersonId } from '../tree-editing/functions';
import { zipSignature } from './constants';
import { ImportProblem, ReadFile, ReadTree } from './models';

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

const noTreeIn = (fileName: string): ImportProblem => ({
  title: translate('treeImport.thereIsNoFamilyTree', { file: fileName }),
  advice: translate('treeImport.lookForFileThatEnds'),
});

const readPackage = async (file: File): Promise<ReadTree | ImportProblem> => {
  const { unpackTree } = await import('../tree-package/functions');
  const unpacked = await unpackTree(file);
  if (!unpacked) return noTreeIn(file.name);
  const read = readTree(file.name, unpacked.data);
  return 'advice' in read ? read : { ...read, photos: unpacked.photosFor(read.content.records) };
};

const describeBackupProblem = (kind: BackupProblemKind, file: string): ImportProblem =>
  kind === 'newer'
    ? {
        title: translate('backup.isFromNewerAner', { file }),
        advice: translate('backup.openAnerAgain'),
      }
    : { title: translate('backup.isDamaged', { file }), advice: translate('backup.copyItAgain') };

// A backup holds what was stored here once, so nothing in it is judged or put right.
const describeBackedUp = (original: BackedUpTree): ReadTree => ({
  ...describeTree(parseRecords(original.gedcom)),
  photos: original.photos,
  original,
});

const readZipped = async (file: File): Promise<ReadFile | ImportProblem> => {
  const [{ readZip }, { BackupProblem }] = await Promise.all([
    import('../zip/functions'),
    import('../backup/backup-problem'),
  ]);
  try {
    const entries = await readZip(file);
    const { isBackup, readBackup } = await import('../backup/functions');
    if (isBackup(entries)) {
      const { trees, damagedTrees } = await readBackup(entries);
      return { trees: trees.map(describeBackedUp), damagedTrees };
    }
  } catch (error) {
    if (error instanceof BackupProblem) return describeBackupProblem(error.kind, file.name);
    if (isBackupName(file.name)) return describeBackupProblem('damaged', file.name);
    throw error;
  }
  const read = await readPackage(file);
  return 'advice' in read ? read : { trees: [read], damagedTrees: [] };
};

const isPacked = async (file: File): Promise<boolean> =>
  (await file.slice(0, 2).text()) === zipSignature;

export const readTrees = async (file: File): Promise<ReadFile | ImportProblem> => {
  if (isBackupName(file.name) || (await isPacked(file))) return readZipped(file);
  const read = readTree(file.name, await file.arrayBuffer());
  return 'advice' in read ? read : { trees: [read], damagedTrees: [] };
};

// For a file that is the place where one tree is saved.
export const readOnlyTree = async (file: File): Promise<ReadTree | ImportProblem> => {
  const read = await readTrees(file);
  if ('advice' in read) return read;
  return read.trees.length + read.damagedTrees.length === 1
    ? read.trees[0]
    : { title: translate('backup.holdsSeveralTrees', { file: file.name }), advice: '' };
};

// A backup can hold many trees. The one that is asked for is the one that is open already.
export const readFile = async (file: File, treeId?: string): Promise<ReadTree | ImportProblem> => {
  const read = await readTrees(file);
  if ('advice' in read) return read;
  return read.trees.find(({ original }) => original?.id === treeId) ?? read.trees[0];
};
