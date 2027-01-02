import { typeOf } from '../photos/functions';
import {
  avifExtension,
  deflatableTypes,
  maximumKeptRatio,
  packableTypes,
  smallestPhotoToPackBytes,
} from './constants';

export { encodeOptions, hasVisibleContent } from './paper';

export const shouldPackPhoto = (file: string, content: Blob): boolean => {
  if (content.size < smallestPhotoToPackBytes) return false;
  const type = content.type || typeOf(file);
  return packableTypes.has(type);
};

export const isDeflatableAttachment = (file: string, content: Blob): boolean => {
  const type = content.type || typeOf(file);
  return deflatableTypes.has(type);
};

export const isWorthKeeping = (originalSize: number, packedSize: number): boolean =>
  packedSize > 0 && packedSize < originalSize * maximumKeptRatio;

export const withAvifExtension = (path: string): string =>
  /\.\w{2,5}$/.test(path)
    ? path.replace(/\.\w{2,5}$/, `.${avifExtension}`)
    : `${path}.${avifExtension}`;

const asciiAt = (bytes: Uint8Array, offset: number): string =>
  String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);

// Detects APNG (acTL chunk before IDAT) and animated WebP (VP8X animation flag or ANIM chunk)
// so multi-frame pictures are never flattened to a single frame.
export const isAnimatedImage = (bytes: Uint8Array, type: string): boolean => {
  if (type === 'image/png' && bytes.length >= 20) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let at = 8;
    while (at + 8 <= bytes.length) {
      const length = view.getUint32(at, false);
      const chunk = asciiAt(bytes, at + 4);
      if (chunk === 'acTL') return true;
      if (chunk === 'IDAT' || chunk === 'IEND') return false;
      at += 12 + length;
    }
    // Conservative fallback when a large metadata/ICC chunk pushed IDAT past the inspected prefix.
    return true;
  }
  if (type === 'image/webp' && bytes.length >= 21) {
    if (asciiAt(bytes, 0) !== 'RIFF' || asciiAt(bytes, 8) !== 'WEBP') return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let at = 12;
    while (at + 8 <= bytes.length) {
      const chunk = asciiAt(bytes, at);
      const length = view.getUint32(at + 4, true);
      if (chunk === 'ANIM') return true;
      if (chunk === 'VP8X' && at + 9 <= bytes.length && (bytes[at + 8] & 0x02) !== 0) return true;
      at += 8 + length + (length & 1);
    }
  }
  return false;
};

// Walks PNG chunk headers (8 bytes each) past arbitrarily large ICC/metadata chunks before IDAT.
export const hasAnimationChunks = async (content: Blob, type: string): Promise<boolean> => {
  if (type === 'image/png') {
    let at = 8;
    while (at + 8 <= content.size) {
      const header = new Uint8Array(await content.slice(at, at + 8).arrayBuffer());
      if (header.length < 8) return true;
      const length = new DataView(header.buffer, header.byteOffset, 8).getUint32(0, false);
      const chunk = asciiAt(header, 4);
      if (chunk === 'acTL') return true;
      if (chunk === 'IDAT' || chunk === 'IEND') return false;
      at += 12 + length;
    }
    return true;
  }
  if (type === 'image/webp') {
    const header = new Uint8Array(await content.slice(0, 4096).arrayBuffer());
    return isAnimatedImage(header, type);
  }
  return false;
};
