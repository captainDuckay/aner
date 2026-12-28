import { FilePickerWindow, PermissionRequest, PermittedHandle } from './models';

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

export const writeToFile = async (handle: FileSystemFileHandle, text: string): Promise<File> => {
  const stream = await handle.createWritable();
  await stream.write(text);
  await stream.close();
  return handle.getFile();
};

export const offerDownload = (fileName: string, text: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/vnd.familysearch.gedcom' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
};
