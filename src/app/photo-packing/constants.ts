export const avifFolder = 'avif/';
export const avifType = 'image/avif';
export const avifExtension = 'avif';

// Files smaller than this save almost nothing, and keeping them skips loading the encoder.
export const smallestPhotoToPackBytes = 16 * 1024;

// Only replace a photo when the packed form is meaningfully smaller.
export const maximumKeptRatio = 0.9;

// Skip decoding images so huge that a browser canvas may fail or run out of memory.
export const largestPackPixels = 36_000_000;

// Start a new decode only while in-flight worker pixels stay below this threshold
// (at most one additional decoded image up to largestPackPixels can enter alongside it).
export const maxActivePixels = 36_000_000;

export const maxWorkers = 4;
export const workerIdleMs = 30_000;
export const jobTimeoutMs = 30_000;
// Maximum time a backup waits for the one-time WASM encoder download before falling back to originals.
export const warmupWaitMs = 40_000;
export const maxCacheBytes = 128 * 1024 * 1024;

// Still raster formats safe to pack into single-frame AVIF.
// Animated PNG/WebP are filtered by chunk inspection; TIFF is omitted because multi-page TIFFs
// flatten to one frame when decoded via canvas.
export const packableTypes: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/bmp',
]);

// Formats whose internal bytes still shrink meaningfully under ZIP deflate.
export const deflatableTypes: ReadonlySet<string> = new Set([
  'application/pdf',
  'image/svg+xml',
  'image/bmp',
  'image/tiff',
  'audio/wav',
  'audio/aiff',
]);

// Quality and speed tuned for libaom (0-100 quality, 0-10 speed, tune 2 = SSIM).
// Quality 75 with full-resolution 4:4:4 chroma prioritizes faint ink and scanned handwriting
// legibility while still saving ~30% on archival scans (plus lossless deflate on PDFs/TIFFs/WAVs).
export const avifQuality = 75;
export const encodeSpeed = 8;
export const ssimTune = 2;

// Minimal valid WASM module using a v128.const SIMD instruction to probe SIMD support.
export const simdProbeBytes = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15,
  253, 98, 11,
]);
