import { avifQuality, encodeSpeed, ssimTune } from './constants';
import { AvifEncodeOptions } from './models';

// Checks that a canvas decode did not fail silently into a blank frame (e.g. Safari canvas limits).
export const hasVisibleContent = (
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): boolean => {
  const total = width * height;
  if (total === 0) return false;
  const step = Math.max(1, Math.floor(total / 256));
  for (let pixel = 0; pixel < total; pixel += step) {
    const at = pixel * 4;
    if (pixels[at + 3] > 0 && (pixels[at] | pixels[at + 1] | pixels[at + 2]) > 0) return true;
  }
  return false;
};

// Uses full-resolution chroma (YUV 4:4:4, subsample: 3) so thin coloured pencil strokes,
// pale stamps, and tinted ink keep crisp colour fidelity without chroma subsampling blur.
export const encodeOptions: AvifEncodeOptions = {
  quality: avifQuality,
  qualityAlpha: -1,
  denoiseLevel: 0,
  tileRowsLog2: 0,
  tileColsLog2: 0,
  speed: encodeSpeed,
  subsample: 3,
  chromaDeltaQ: true,
  sharpness: 1,
  enableSharpYUV: false,
  tune: ssimTune,
  bitDepth: 8,
};
