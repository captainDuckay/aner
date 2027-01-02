import {
  deflateMethod,
  directoryEndSignature,
  directoryEndSize,
  encryptedFlag,
  entryHeaderSize,
  entrySignature,
  largestSize,
  localHeaderSignature,
  localHeaderSize,
  longestComment,
  mostEntries,
  storedMethod,
  utf8Flag,
  versionNeeded,
} from './constants';
import { ZipEntry, ZipFile } from './models';

const checksumTable = Uint32Array.from({ length: 256 }, (_, byte) =>
  Array.from({ length: 8 }).reduce<number>(
    (value) => (value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1),
    byte,
  ),
);

export const checksumOf = async (content: Blob): Promise<number> => {
  let checksum = 0xffffffff;
  for (const byte of new Uint8Array(await content.arrayBuffer())) {
    checksum = checksumTable[(checksum ^ byte) & 0xff] ^ (checksum >>> 8);
  }
  return ~checksum >>> 0;
};

const viewOf = async (file: Blob, start: number, end: number): Promise<DataView> =>
  new DataView(await file.slice(start, end).arrayBuffer());

const decodeName = (bytes: Uint8Array): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
};

const findDirectoryEnd = (tail: DataView): number => {
  for (let at = tail.byteLength - directoryEndSize; at >= 0; at--) {
    if (tail.getUint32(at, true) === directoryEndSignature) return at;
  }
  throw new Error('This is not a zip file');
};

const readContent = async (
  file: Blob,
  start: number,
  packedSize: number,
  method: number,
): Promise<Blob> => {
  const header = await viewOf(file, start, start + localHeaderSize);
  if (header.getUint32(0, true) !== localHeaderSignature) throw new Error('The file is damaged');
  const from = start + localHeaderSize + header.getUint16(26, true) + header.getUint16(28, true);
  const packed = file.slice(from, from + packedSize);
  if (method === storedMethod) return packed;
  if (method !== deflateMethod) throw new Error('The file is packed in an unknown way');
  return new Response(packed.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
};

export const readZip = async (file: Blob): Promise<readonly ZipEntry[]> => {
  const tailStart = Math.max(0, file.size - directoryEndSize - longestComment);
  const tail = await viewOf(file, tailStart, file.size);
  const end = findDirectoryEnd(tail);
  const count = tail.getUint16(end + 10, true);
  const start = tail.getUint32(end + 16, true);
  if (start === largestSize || count === mostEntries) throw new Error('The file is too large');

  const directory = await viewOf(file, start, start + tail.getUint32(end + 12, true));
  const entries: ZipEntry[] = [];
  for (let at = 0; entries.length < count && at < directory.byteLength;) {
    if (directory.getUint32(at, true) !== entrySignature) throw new Error('The file is damaged');
    const flags = directory.getUint16(at + 8, true);
    if (flags & encryptedFlag) throw new Error('The file is locked with a password');
    const method = directory.getUint16(at + 10, true);
    const packedSize = directory.getUint32(at + 20, true);
    const nameLength = directory.getUint16(at + 28, true);
    const offset = directory.getUint32(at + 42, true);
    entries.push({
      name: decodeName(new Uint8Array(directory.buffer, at + entryHeaderSize, nameLength)),
      size: directory.getUint32(at + 24, true),
      checksum: directory.getUint32(at + 16, true),
      read: () => readContent(file, offset, packedSize, method),
    });
    at +=
      entryHeaderSize +
      nameLength +
      directory.getUint16(at + 30, true) +
      directory.getUint16(at + 32, true);
  }
  return entries;
};

const toBytes = (size: number, fields: readonly (readonly [number, 2 | 4, number])[]) => {
  const view = new DataView(new ArrayBuffer(size));
  for (const [at, width, value] of fields) {
    if (width === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
  }
  return view.buffer;
};

const toZipDate = (date: Date): number =>
  ((Math.max(date.getFullYear(), 1980) - 1980) << 9) |
  ((date.getMonth() + 1) << 5) |
  date.getDate();

const toZipTime = (date: Date): number =>
  (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);

export const deflateFile = async (
  name: string,
  content: Blob,
  knownChecksum?: number,
): Promise<ZipFile> => {
  const stream = content.stream().pipeThrough(new CompressionStream('deflate-raw'));
  const [checksum, deflated] = await Promise.all([
    knownChecksum ?? checksumOf(content),
    new Response(stream).blob(),
  ]);
  return { name, content, checksum, deflated: deflated.size < content.size ? deflated : undefined };
};

// Photos are packed already, so a file is stored as it is unless it comes with a smaller form.
export const writeZip = (files: readonly ZipFile[], now: Date): Blob => {
  const [date, time] = [toZipDate(now), toZipTime(now)];
  const contents: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;
  for (const { name, content, checksum, deflated } of files) {
    const encodedName = new TextEncoder().encode(name);
    const packed = deflated ?? content;
    const method = deflated ? deflateMethod : storedMethod;
    contents.push(
      toBytes(localHeaderSize, [
        [0, 4, localHeaderSignature],
        [4, 2, versionNeeded],
        [6, 2, utf8Flag],
        [8, 2, method],
        [10, 2, time],
        [12, 2, date],
        [14, 4, checksum],
        [18, 4, packed.size],
        [22, 4, content.size],
        [26, 2, encodedName.length],
      ]),
      encodedName,
      packed,
    );
    directory.push(
      toBytes(entryHeaderSize, [
        [0, 4, entrySignature],
        [4, 2, versionNeeded],
        [6, 2, versionNeeded],
        [8, 2, utf8Flag],
        [10, 2, method],
        [12, 2, time],
        [14, 2, date],
        [16, 4, checksum],
        [20, 4, packed.size],
        [24, 4, content.size],
        [28, 2, encodedName.length],
        [42, 4, offset],
      ]),
      encodedName,
    );
    offset += localHeaderSize + encodedName.length + packed.size;
    directorySize += entryHeaderSize + encodedName.length;
  }
  if (offset + directorySize >= largestSize || files.length >= mostEntries) {
    throw new Error('The photos take up more than 4 GB, which is too much for one file');
  }
  const end = toBytes(directoryEndSize, [
    [0, 4, directoryEndSignature],
    [8, 2, files.length],
    [10, 2, files.length],
    [12, 4, directorySize],
    [16, 4, offset],
  ]);
  return new Blob([...contents, ...directory, end], { type: 'application/zip' });
};
