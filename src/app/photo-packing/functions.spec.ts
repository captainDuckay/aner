import { describe, expect, it } from 'vite-plus/test';
import {
  encodeOptions,
  hasAnimationChunks,
  hasVisibleContent,
  isAnimatedImage,
  isDeflatableAttachment,
  isWorthKeeping,
  shouldPackPhoto,
  withAvifExtension,
} from './functions';

const solidRgba = (
  width: number,
  height: number,
  [r, g, b, a]: readonly [number, number, number, number],
): Uint8ClampedArray => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  }
  return data;
};

const pngWithChunks = (chunks: readonly (readonly [string, number])[]): Uint8Array<ArrayBuffer> => {
  const total = 8 + chunks.reduce((sum, [, size]) => sum + 12 + size, 0);
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10], 0);
  let at = 8;
  for (const [name, size] of chunks) {
    view.setUint32(at, size, false);
    for (let i = 0; i < 4; i += 1) bytes[at + 4 + i] = name.charCodeAt(i);
    at += 12 + size;
  }
  return bytes;
};

const webpWithChunk = (chunk: string, flags = 0): Uint8Array => {
  const bytes = new Uint8Array(24);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) bytes[offset + i] = text.charCodeAt(i);
  };
  write(0, 'RIFF');
  write(8, 'WEBP');
  write(12, chunk);
  bytes[16] = 4;
  bytes[20] = flags;
  return bytes;
};

describe('photo packing rules', () => {
  it('only packs large single-frame raster photos and skips TIFF and AVIF', () => {
    const big = (type: string) => new Blob([new Uint8Array(20 * 1024)], { type });
    const small = new Blob([new Uint8Array(1024)], { type: 'image/jpeg' });
    expect(shouldPackPhoto('photos/page.jpg', big('image/jpeg'))).toBe(true);
    expect(shouldPackPhoto('photos/page.png', big('image/png'))).toBe(true);
    expect(shouldPackPhoto('photos/multipage.tiff', big('image/tiff'))).toBe(false);
    expect(shouldPackPhoto('photos/page.avif', big('image/avif'))).toBe(false);
    expect(shouldPackPhoto('documents/book.pdf', big('application/pdf'))).toBe(false);
    expect(shouldPackPhoto('photos/tiny.jpg', small)).toBe(false);
  });

  it('identifies attachments that still shrink under ZIP deflate', () => {
    const blob = (type: string) => new Blob(['x'], { type });
    expect(isDeflatableAttachment('documents/book.pdf', blob('application/pdf'))).toBe(true);
    expect(isDeflatableAttachment('photos/scan.tiff', blob('image/tiff'))).toBe(true);
    expect(isDeflatableAttachment('photos/crest.svg', blob('image/svg+xml'))).toBe(true);
    expect(isDeflatableAttachment('recordings/voice.wav', blob('audio/wav'))).toBe(true);
    expect(isDeflatableAttachment('photos/page.jpg', blob('image/jpeg'))).toBe(false);
    expect(isDeflatableAttachment('photos/page.avif', blob('image/avif'))).toBe(false);
  });

  it('only keeps a packed file when it saves at least ten percent', () => {
    expect(isWorthKeeping(1000, 899)).toBe(true);
    expect(isWorthKeeping(1000, 900)).toBe(false);
    expect(isWorthKeeping(1000, 0)).toBe(false);
  });

  it('replaces the file extension with .avif', () => {
    expect(withAvifExtension('photos/register.jpg')).toBe('photos/register.avif');
    expect(withAvifExtension('photos/scan.JPEG')).toBe('photos/scan.avif');
    expect(withAvifExtension('photos/untitled')).toBe('photos/untitled.avif');
  });

  it('detects animated PNG and animated WebP, even past large ICC profiles', async () => {
    expect(
      isAnimatedImage(
        pngWithChunks([
          ['IHDR', 13],
          ['acTL', 8],
          ['IDAT', 4],
          ['IEND', 0],
        ]),
        'image/png',
      ),
    ).toBe(true);
    expect(
      isAnimatedImage(
        pngWithChunks([
          ['IHDR', 13],
          ['IDAT', 4],
          ['IEND', 0],
        ]),
        'image/png',
      ),
    ).toBe(false);
    // Truncated prefix before IDAT conservatively reports animated.
    const apngAfterLargeIcc = pngWithChunks([
      ['IHDR', 13],
      ['iCCP', 6000],
      ['acTL', 8],
      ['IDAT', 4],
      ['IEND', 0],
    ]);
    expect(isAnimatedImage(apngAfterLargeIcc.slice(0, 4096), 'image/png')).toBe(true);
    expect(await hasAnimationChunks(new Blob([apngAfterLargeIcc]), 'image/png')).toBe(true);

    const stillAfterLargeIcc = pngWithChunks([
      ['IHDR', 13],
      ['iCCP', 6000],
      ['IDAT', 4],
      ['IEND', 0],
    ]);
    expect(await hasAnimationChunks(new Blob([stillAfterLargeIcc]), 'image/png')).toBe(false);

    expect(isAnimatedImage(webpWithChunk('VP8X', 0x02), 'image/webp')).toBe(true);
    expect(isAnimatedImage(webpWithChunk('ANIM'), 'image/webp')).toBe(true);
    expect(isAnimatedImage(webpWithChunk('VP8X', 0x00), 'image/webp')).toBe(false);
    expect(isAnimatedImage(webpWithChunk('VP8 '), 'image/webp')).toBe(false);
  });
});

describe('image analysis and encoding options', () => {
  it('detects blank or fully transparent decoded frames', () => {
    expect(hasVisibleContent(solidRgba(32, 32, [0, 0, 0, 0]), 32, 32)).toBe(false);
    expect(hasVisibleContent(solidRgba(32, 32, [0, 0, 0, 255]), 32, 32)).toBe(false);
    expect(hasVisibleContent(solidRgba(32, 32, [120, 110, 100, 255]), 32, 32)).toBe(true);
  });

  it('uses full-resolution chroma (4:4:4) and high quality for faint and coloured ink legibility', () => {
    expect(encodeOptions.subsample).toBe(3);
    expect(encodeOptions.enableSharpYUV).toBe(false);
    expect(encodeOptions.chromaDeltaQ).toBe(true);
    expect(encodeOptions.quality).toBeGreaterThanOrEqual(75);
  });
});
