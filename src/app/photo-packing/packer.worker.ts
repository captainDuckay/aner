import { avifFolder, simdProbeBytes } from './constants';
import { AvifEncoderModule, AvifModuleFactory, PackJob, PackResult } from './models';
import { encodeOptions } from './paper';

let encoderPromise: Promise<AvifEncoderModule> | undefined;

const supportsSimd = (): boolean => {
  try {
    return typeof WebAssembly !== 'undefined' && WebAssembly.validate(simdProbeBytes);
  } catch {
    return false;
  }
};

const loadEncoder = (baseUrl: string, version: string): Promise<AvifEncoderModule> => {
  encoderPromise ??= (async () => {
    const file = supportsSimd() ? 'avif_enc_simd.js' : 'avif_enc.js';
    const address = new URL(`${avifFolder}${file}?${version}`, baseUrl).href;
    const loaded = (await import(/* @vite-ignore */ address)) as {
      readonly default: AvifModuleFactory;
    };
    return loaded.default({
      noInitialRun: true,
      locateFile: (path) => new URL(`${avifFolder}${path}?${version}`, baseUrl).href,
    });
  })().catch((error) => {
    encoderPromise = undefined;
    throw error;
  });
  return encoderPromise;
};

interface WorkerScope {
  addEventListener(type: 'message', listener: (event: MessageEvent<PackJob>) => void): void;
  postMessage(message: PackResult, transfer?: Transferable[]): void;
}

const workerScope = globalThis as unknown as WorkerScope;

workerScope.addEventListener('message', ({ data }: MessageEvent<PackJob>) => {
  void (async () => {
    try {
      const encoder = await loadEncoder(data.baseUrl, data.version);
      if (data.kind === 'warmup') {
        workerScope.postMessage({ id: data.id, ready: true });
        return;
      }
      const bytes = new Uint8Array(data.pixels);
      const encoded = encoder.encode(bytes, data.width, data.height, encodeOptions);
      if (!encoded || encoded.byteLength === 0) {
        encoderPromise = undefined;
        workerScope.postMessage({ id: data.id, error: 'AVIF encoding returned no data' });
        return;
      }
      // Copy out of WASM linear memory before transferring so the heap stays intact.
      const copy = new Uint8Array(encoded.byteLength);
      copy.set(encoded);
      workerScope.postMessage({ id: data.id, encoded: copy.buffer }, [copy.buffer]);
    } catch (error) {
      encoderPromise = undefined;
      workerScope.postMessage({
        id: data.id,
        error: error instanceof Error ? error.message : 'AVIF encoding failed',
      });
    }
  })();
});
