import { translate } from '../language/functions';
import { backupTypes, gedcomType, packageTypes } from './constants';
import { FilePickerWindow, FileTypeFilter, PermissionRequest, PermittedHandle } from './models';

export const findFilePickers = (): FilePickerWindow | undefined =>
  'showOpenFilePicker' in globalThis ? (globalThis as unknown as FilePickerWindow) : undefined;

export const isCancelled = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'AbortError';

export const isPermitted = async (
  handle: FileSystemFileHandle,
  mode: PermissionRequest['mode'],
): Promise<boolean> => {
  const permitted = handle as PermittedHandle;
  return !permitted.queryPermission || (await permitted.queryPermission({ mode })) === 'granted';
};

export const askPermission = async (
  handle: FileSystemFileHandle,
  mode: PermissionRequest['mode'],
): Promise<boolean> =>
  (await isPermitted(handle, mode)) ||
  (await (handle as PermittedHandle).requestPermission({ mode })) === 'granted';

export const writeToFile = async (handle: FileSystemFileHandle, content: Blob): Promise<File> => {
  const stream = await handle.createWritable();
  await stream.write(content);
  await stream.close();
  return handle.getFile();
};

export const offerDownload = (fileName: string, content: Blob): void => {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
};

export const canShare = (file: File): boolean =>
  'canShare' in navigator && navigator.canShare({ files: [file] });

export const shareFile = async (file: File): Promise<void> => {
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (!isCancelled(error)) offerDownload(file.name, file);
  }
};

export const chooseFiles = (
  source: 'folder' | readonly string[],
  isMultiple = true,
): Promise<readonly File[]> =>
  new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = isMultiple;
    if (source === 'folder') input.webkitdirectory = true;
    else input.accept = source.join();
    input.onchange = () => resolve([...(input.files ?? [])]);
    input.oncancel = () => resolve([]);
    input.click();
  });

export const gedcomFileTypes = (): readonly FileTypeFilter[] => [
  { description: translate('fileAccess.gedcomFamilyTree'), accept: { [gedcomType]: ['.ged'] } },
];

export const treeFileTypes = (): readonly FileTypeFilter[] => [
  {
    description: translate('common.familyTree'),
    accept: { [gedcomType]: ['.ged', '.gedcom'], ...packageTypes, ...backupTypes },
  },
];

export const packageFileTypes = (): readonly FileTypeFilter[] => [
  { description: translate('fileAccess.familyTreeWithPhotos'), accept: packageTypes },
];

export const backupFileTypes = (): readonly FileTypeFilter[] => [
  { description: translate('fileAccess.backup'), accept: backupTypes },
];
