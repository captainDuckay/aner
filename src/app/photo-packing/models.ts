import { StoredPhoto } from '../photo-archive/models';

export interface AvifEncodeOptions {
  readonly quality: number;
  readonly qualityAlpha: number;
  readonly denoiseLevel: number;
  readonly tileRowsLog2: number;
  readonly tileColsLog2: number;
  readonly speed: number;
  readonly subsample: number;
  readonly chromaDeltaQ: boolean;
  readonly sharpness: number;
  readonly enableSharpYUV: boolean;
  readonly tune: number;
  readonly bitDepth: number;
}

export interface AvifEncoderModule {
  encode(
    data: Uint8Array,
    width: number,
    height: number,
    options: AvifEncodeOptions,
  ): Uint8Array | null;
}

export type AvifModuleFactory = (options?: {
  readonly noInitialRun?: boolean;
  readonly locateFile?: (path: string) => string;
}) => Promise<AvifEncoderModule>;

export interface WarmupJob {
  readonly kind: 'warmup';
  readonly id: number;
  readonly baseUrl: string;
  readonly version: string;
}

export interface EncodeJob {
  readonly kind: 'encode';
  readonly id: number;
  readonly baseUrl: string;
  readonly version: string;
  readonly pixels: ArrayBuffer;
  readonly width: number;
  readonly height: number;
}

export type PackJob = WarmupJob | EncodeJob;

export interface PackResult {
  readonly id: number;
  readonly ready?: boolean;
  readonly encoded?: ArrayBuffer;
  readonly error?: string;
}

export interface PackedPhoto extends StoredPhoto {
  readonly wasPacked: boolean;
}
