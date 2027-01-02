import { DestroyRef, Injector, runInInjectionContext } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { avifType, jobTimeoutMs, maxActivePixels, warmupWaitMs, workerIdleMs } from './constants';
import { PackJob, PackResult } from './models';
import { PhotoPacking } from './photo-packing';

interface MockWorkerInstance {
  onmessage: ((event: MessageEvent<PackResult>) => void) | null;
  onerror: ((event: Event) => void) | null;
  readonly posted: PackJob[];
  terminated: boolean;
  postMessage: (job: PackJob, transfer?: Transferable[]) => void;
  terminate: () => void;
}

const makeBlob = (bytes: number, type = 'image/jpeg', seed = 1): Blob => {
  const data = new Uint8Array(bytes);
  data[0] = seed & 0xff;
  data[1] = (seed >> 8) & 0xff;
  return new Blob([data], { type });
};

const makeApng = (bytes: number, iccBytes = 0): Blob => {
  const headerLen = 8 + (12 + 13) + (iccBytes > 0 ? 12 + iccBytes : 0) + (12 + 8) + (12 + 4);
  const data = new Uint8Array(Math.max(bytes, headerLen));
  const view = new DataView(data.buffer);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  let at = 8;
  const writeChunk = (name: string, length: number) => {
    view.setUint32(at, length, false);
    for (let i = 0; i < 4; i += 1) data[at + 4 + i] = name.charCodeAt(i);
    at += 12 + length;
  };
  writeChunk('IHDR', 13);
  if (iccBytes > 0) writeChunk('iCCP', iccBytes);
  writeChunk('acTL', 8);
  writeChunk('IDAT', 4);
  return new Blob([data], { type: 'image/png' });
};

const createPacking = (): { readonly packing: PhotoPacking; readonly destroy: () => void } => {
  const callbacks: (() => void)[] = [];
  const injector = Injector.create({
    providers: [
      {
        provide: DestroyRef,
        useValue: {
          onDestroy: (callback: () => void) => {
            callbacks.push(callback);
            return () => undefined;
          },
        },
      },
    ],
  });
  const packing = runInInjectionContext(injector, () => new PhotoPacking());
  return { packing, destroy: () => callbacks.forEach((callback) => callback()) };
};

describe('PhotoPacking', () => {
  let workers: MockWorkerInstance[];
  let workerHandler: (worker: MockWorkerInstance, job: PackJob) => void;
  let decodeDims: { width: number; height: number };
  let avifDecodeResult: 'match' | 'wrongSize' | 'throw';
  let decodeCalls: number;
  let activeDecodes: number;
  let maxConcurrentDecodes: number;
  let savedGlobals: Record<string, unknown>;

  beforeEach(() => {
    workers = [];
    decodeDims = { width: 100, height: 100 };
    avifDecodeResult = 'match';
    decodeCalls = 0;
    activeDecodes = 0;
    maxConcurrentDecodes = 0;
    workerHandler = (worker, job) => {
      if (job.kind === 'warmup') {
        queueMicrotask(() => {
          worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, ready: true } }));
        });
        return;
      }
      const encoded = new Uint8Array(4000).buffer;
      queueMicrotask(() => {
        worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, encoded } }));
      });
    };

    const g = globalThis as Record<string, unknown>;
    savedGlobals = {
      Worker: g['Worker'],
      createImageBitmap: g['createImageBitmap'],
      OffscreenCanvas: g['OffscreenCanvas'],
      document: g['document'],
      navigator: g['navigator'],
    };

    class MockWorker implements MockWorkerInstance {
      onmessage: ((event: MessageEvent<PackResult>) => void) | null = null;
      onerror: ((event: Event) => void) | null = null;
      readonly posted: PackJob[] = [];
      terminated = false;

      constructor() {
        workers.push(this);
      }

      postMessage(job: PackJob): void {
        this.posted.push(job);
        workerHandler(this, job);
      }

      terminate(): void {
        this.terminated = true;
      }
    }

    class MockOffscreenCanvas {
      constructor(
        readonly width: number,
        readonly height: number,
      ) {}

      getContext() {
        const size = this.width * this.height * 4;
        return {
          drawImage: () => undefined,
          getImageData: () => {
            const data = new Uint8ClampedArray(size);
            data.fill(180);
            return { data };
          },
        };
      }
    }

    g['Worker'] = MockWorker;
    g['OffscreenCanvas'] = MockOffscreenCanvas;
    g['document'] = { baseURI: 'https://aner.app/' };
    Object.defineProperty(globalThis, 'navigator', {
      value: { hardwareConcurrency: 2 },
      configurable: true,
    });
    g['createImageBitmap'] = async (blob: Blob) => {
      if (blob.type === avifType) {
        if (avifDecodeResult === 'throw') throw new Error('AVIF unsupported');
        const width = avifDecodeResult === 'wrongSize' ? decodeDims.width + 1 : decodeDims.width;
        return { width, height: decodeDims.height, close: () => undefined };
      }
      decodeCalls += 1;
      activeDecodes += 1;
      maxConcurrentDecodes = Math.max(maxConcurrentDecodes, activeDecodes);
      await Promise.resolve();
      activeDecodes -= 1;
      return { width: decodeDims.width, height: decodeDims.height, close: () => undefined };
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    const g = globalThis as Record<string, unknown>;
    for (const [key, value] of Object.entries(savedGlobals)) {
      if (key === 'navigator') {
        Object.defineProperty(globalThis, 'navigator', { value, configurable: true });
      } else if (value === undefined) {
        delete g[key];
      } else {
        g[key] = value;
      }
    }
  });

  it('packs a photo into AVIF, verifies decode, and serves repeat calls from cache', async () => {
    const { packing, destroy } = createPacking();
    const photo = makeBlob(30 * 1024, 'image/jpeg', 7);

    const first = await packing.pack('photos/scan.jpg', photo);
    expect(first.wasPacked).toBe(true);
    expect(first.content.type).toBe(avifType);
    expect(first.content.size).toBe(4000);
    expect(decodeCalls).toBe(1);

    const second = await packing.pack('photos/scan.jpg', photo);
    expect(second.wasPacked).toBe(true);
    expect(second.checksum).toBe(first.checksum);
    expect(decodeCalls).toBe(1);
    destroy();
  });

  it('remembers photos that miss the 10% threshold so they are not encoded twice', async () => {
    const { packing, destroy } = createPacking();
    workerHandler = (worker, job) => {
      if (job.kind === 'warmup') {
        queueMicrotask(() => {
          worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, ready: true } }));
        });
        return;
      }
      const encoded = new Uint8Array(29 * 1024).buffer;
      queueMicrotask(() => {
        worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, encoded } }));
      });
    };
    const photo = makeBlob(30 * 1024, 'image/jpeg', 9);

    const first = await packing.pack('photos/dense.jpg', photo);
    expect(first.wasPacked).toBe(false);
    expect(first.content).toBe(photo);
    expect(decodeCalls).toBe(1);

    const second = await packing.pack('photos/dense.jpg', photo);
    expect(second.wasPacked).toBe(false);
    expect(decodeCalls).toBe(1);
    destroy();
  });

  it('skips animated PNGs (even after a large ICC profile) without spawning a worker', async () => {
    const { packing, destroy } = createPacking();
    const apng = makeApng(30 * 1024, 6000);

    const result = await packing.pack('photos/anim.png', apng);
    expect(result.wasPacked).toBe(false);
    expect(workers).toHaveLength(0);
    expect(decodeCalls).toBe(0);
    destroy();
  });

  it('falls back to original if the browser cannot decode the packed AVIF at the same size', async () => {
    const { packing, destroy } = createPacking();
    avifDecodeResult = 'wrongSize';
    const photo = makeBlob(30 * 1024, 'image/jpeg', 11);

    const result = await packing.pack('photos/scan.jpg', photo);
    expect(result.wasPacked).toBe(false);
    expect(result.content).toBe(photo);
    destroy();
  });

  it('does not cache transient encoder errors as permanent skips and retries cleanly', async () => {
    const { packing, destroy } = createPacking();
    let failEncode = true;
    workerHandler = (worker, job) => {
      queueMicrotask(() => {
        if (job.kind === 'warmup') {
          worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, ready: true } }));
          return;
        }
        if (failEncode) {
          failEncode = false;
          worker.onmessage?.(
            new MessageEvent('message', {
              data: { id: job.id, encoded: undefined, error: 'WASM abort' },
            }),
          );
          return;
        }
        worker.onmessage?.(
          new MessageEvent('message', {
            data: { id: job.id, encoded: new Uint8Array(4000).buffer },
          }),
        );
      });
    };

    const samePhoto = makeBlob(30 * 1024, 'image/jpeg', 42);
    const first = await packing.pack('photos/a.jpg', samePhoto);
    expect(first.wasPacked).toBe(false);
    expect(workers[0].terminated).toBe(true);

    // Retrying the exact same photo succeeds once the worker recovers.
    const second = await packing.pack('photos/a.jpg', samePhoto);
    expect(second.wasPacked).toBe(true);
    expect(workers).toHaveLength(2);
    expect(workers[1].terminated).toBe(false);
    destroy();
  });

  it('fails fast across a whole batch when the worker fails to load, then retries on the next backup', async () => {
    const { packing, destroy } = createPacking();
    let broken = true;
    workerHandler = (worker, job) => {
      queueMicrotask(() => {
        if (broken) {
          worker.onerror?.(new Event('error'));
          return;
        }
        if (job.kind === 'warmup') {
          worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, ready: true } }));
          return;
        }
        worker.onmessage?.(
          new MessageEvent('message', {
            data: { id: job.id, encoded: new Uint8Array(4000).buffer },
          }),
        );
      });
    };

    const photos = Array.from({ length: 12 }, (_, i) => makeBlob(30 * 1024, 'image/jpeg', i + 100));
    const failed = await Promise.all(photos.map((p, i) => packing.pack(`photos/${i}.jpg`, p)));
    expect(failed.every((r) => !r.wasPacked)).toBe(true);
    // Warmup failed once and none of the 12 photos were decoded or timed out.
    expect(workers).toHaveLength(1);
    expect(decodeCalls).toBe(0);

    // Once the encoder comes back, the next backup packs all 12 photos cleanly.
    broken = false;
    const recovered = await Promise.all(photos.map((p, i) => packing.pack(`photos/${i}.jpg`, p)));
    expect(recovered.every((r) => r.wasPacked)).toBe(true);
    destroy();
  });

  it('allows a slow first encoder download past jobTimeoutMs without timing out photos', async () => {
    vi.useFakeTimers();
    const { packing, destroy } = createPacking();
    workerHandler = (worker, job) => {
      if (job.kind === 'warmup') {
        setTimeout(() => {
          worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, ready: true } }));
        }, jobTimeoutMs + 5000);
        return;
      }
      queueMicrotask(() => {
        worker.onmessage?.(
          new MessageEvent('message', {
            data: { id: job.id, encoded: new Uint8Array(4000).buffer },
          }),
        );
      });
    };

    const pending = packing.pack('photos/slow-net.jpg', makeBlob(30 * 1024, 'image/jpeg', 55));
    await vi.advanceTimersByTimeAsync(jobTimeoutMs + 6000);
    const result = await pending;
    expect(result.wasPacked).toBe(true);
    destroy();
  });

  it('falls back to originals when warmup stalls past warmupWaitMs, then packs once it finishes', async () => {
    vi.useFakeTimers();
    const { packing, destroy } = createPacking();
    let finishWarmup: (() => void) | undefined;
    workerHandler = (worker, job) => {
      if (job.kind === 'warmup') {
        finishWarmup = () =>
          worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, ready: true } }));
        return;
      }
      queueMicrotask(() => {
        worker.onmessage?.(
          new MessageEvent('message', {
            data: { id: job.id, encoded: new Uint8Array(4000).buffer },
          }),
        );
      });
    };

    const photo = makeBlob(30 * 1024, 'image/jpeg', 66);
    const stalled = packing.pack('photos/stalled.jpg', photo);
    await vi.advanceTimersByTimeAsync(warmupWaitMs + 50);
    expect((await stalled).wasPacked).toBe(false);

    // Once the background warmup download eventually finishes, the next backup packs immediately.
    finishWarmup?.();
    await vi.advanceTimersByTimeAsync(0);
    const next = packing.pack('photos/stalled.jpg', photo);
    await vi.advanceTimersByTimeAsync(0);
    expect((await next).wasPacked).toBe(true);
    destroy();
  });

  it('terminates a stuck worker on encode timeout and resolves to the original', async () => {
    vi.useFakeTimers();
    const { packing, destroy } = createPacking();
    workerHandler = (worker, job) => {
      if (job.kind === 'warmup') {
        queueMicrotask(() => {
          worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, ready: true } }));
        });
      }
      // Encode never responds.
    };
    const photo = makeBlob(30 * 1024, 'image/jpeg', 13);
    const pending = packing.pack('photos/stuck.jpg', photo);
    await vi.advanceTimersByTimeAsync(jobTimeoutMs + 50);

    const result = await pending;
    expect(result.wasPacked).toBe(false);
    expect(workers).toHaveLength(1);
    expect(workers[0].terminated).toBe(true);
    destroy();
  });

  it('terminates idle workers after the idle timeout', async () => {
    vi.useFakeTimers();
    const { packing, destroy } = createPacking();
    const photo = makeBlob(30 * 1024, 'image/jpeg', 14);
    const pending = packing.pack('photos/a.jpg', photo);
    await vi.advanceTimersByTimeAsync(0);
    const result = await pending;
    expect(result.wasPacked).toBe(true);
    expect(workers[0].terminated).toBe(false);

    await vi.advanceTimersByTimeAsync(workerIdleMs + 50);
    expect(workers[0].terminated).toBe(true);
    destroy();
  });

  it('limits decoding by worker slots and pixel budget instead of decoding every photo at once', async () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: { hardwareConcurrency: 4 },
      configurable: true,
    });
    const { packing, destroy } = createPacking();
    // Each photo is 20M pixels (< 36M max); two fill the 36M pixel budget even with 4 worker slots.
    decodeDims = { width: 5000, height: 4000 };
    expect(decodeDims.width * decodeDims.height * 2).toBeGreaterThan(maxActivePixels);

    const pendingJobs: { worker: MockWorkerInstance; job: PackJob }[] = [];
    workerHandler = (worker, job) => {
      if (job.kind === 'warmup') {
        queueMicrotask(() => {
          worker.onmessage?.(new MessageEvent('message', { data: { id: job.id, ready: true } }));
        });
        return;
      }
      pendingJobs.push({ worker, job });
    };

    const p1 = packing.pack('photos/1.jpg', makeBlob(30 * 1024, 'image/jpeg', 21));
    const p2 = packing.pack('photos/2.jpg', makeBlob(30 * 1024, 'image/jpeg', 22));
    const p3 = packing.pack('photos/3.jpg', makeBlob(30 * 1024, 'image/jpeg', 23));

    const waitTurn = () => new Promise((resolve) => setTimeout(resolve, 10));
    while (pendingJobs.length < 2) await waitTurn();
    expect(decodeCalls).toBe(2);
    expect(maxConcurrentDecodes).toBe(1);
    expect(pendingJobs).toHaveLength(2);

    while (pendingJobs.length > 0 || decodeCalls < 3) {
      const next = pendingJobs.shift();
      if (next) {
        next.worker.onmessage?.(
          new MessageEvent('message', {
            data: { id: next.job.id, encoded: new Uint8Array(4000).buffer },
          }),
        );
      }
      await waitTurn();
    }

    const results = await Promise.all([p1, p2, p3]);
    expect(results.every((r) => r.wasPacked)).toBe(true);
    destroy();
  });
});
