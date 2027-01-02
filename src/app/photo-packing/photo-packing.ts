import { DestroyRef, Injectable, inject } from '@angular/core';
import { version } from '@jsquash/avif/package.json';
import { StoredPhoto } from '../photo-archive/models';
import { typeOf } from '../photos/functions';
import { checksumOf } from '../zip/functions';
import {
  avifType,
  jobTimeoutMs,
  largestPackPixels,
  maxActivePixels,
  maxCacheBytes,
  maxWorkers,
  warmupWaitMs,
  workerIdleMs,
} from './constants';
import {
  hasAnimationChunks,
  hasVisibleContent,
  isWorthKeeping,
  shouldPackPhoto,
} from './functions';
import { EncodeJob, PackedPhoto, PackResult, WarmupJob } from './models';

interface WorkerSlot {
  readonly worker: Worker;
  jobId: number | undefined;
  pixels: number;
  retired: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
}

interface QueuedTask {
  readonly content: Blob;
  readonly resolve: (
    encoded:
      | { readonly data: ArrayBuffer; readonly width: number; readonly height: number }
      | undefined,
  ) => void;
}

type CacheEntry = StoredPhoto | 'skip';

const decodeToPixels = async (
  content: Blob,
): Promise<
  { readonly pixels: ArrayBuffer; readonly width: number; readonly height: number } | undefined
> => {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') {
    return undefined;
  }
  const bitmap = await createImageBitmap(content);
  const { width, height } = bitmap;
  try {
    if (width === 0 || height === 0 || width * height > largestPackPixels) return undefined;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    context.drawImage(bitmap, 0, 0);
    const image = context.getImageData(0, 0, width, height);
    if (!hasVisibleContent(image.data, width, height)) return undefined;
    return { pixels: image.data.buffer, width, height };
  } finally {
    bitmap.close();
  }
};

// Confirms that this browser can actually decode the AVIF it just produced.
const canDecodeAtSize = async (blob: Blob, width: number, height: number): Promise<boolean> => {
  if (typeof createImageBitmap !== 'function') return false;
  try {
    const bitmap = await createImageBitmap(blob);
    const matches = bitmap.width === width && bitmap.height === height;
    bitmap.close();
    return matches;
  } catch {
    return false;
  }
};

@Injectable({ providedIn: 'root' })
export class PhotoPacking {
  readonly #slots: WorkerSlot[] = [];
  readonly #queue: QueuedTask[] = [];
  readonly #pending = new Map<
    number,
    {
      readonly slot: WorkerSlot;
      readonly finish: (result: PackResult | undefined) => void;
    }
  >();
  readonly #cache = new Map<string, CacheEntry>();
  #cachedBytes = 0;
  #activePixels = 0;
  #isDecoding = false;
  #inFlight = 0;
  #warmupLoad: Promise<boolean> | undefined;
  #warmupSettled: boolean | undefined;
  #batchWarmup: Promise<boolean> | undefined;
  #batchTimer: ReturnType<typeof setTimeout> | undefined;
  #nextId = 1;
  #idleTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.#terminateAll());
  }

  async pack(file: string, content: Blob, checksum?: number): Promise<PackedPhoto> {
    const originalChecksum = checksum ?? (await checksumOf(content));
    const keepOriginal = (): PackedPhoto => ({
      content,
      checksum: originalChecksum,
      wasPacked: false,
    });
    if (typeof Worker === 'undefined' || !shouldPackPhoto(file, content)) return keepOriginal();

    const cacheKey = `${originalChecksum}:${content.size}`;
    const cached = this.#cache.get(cacheKey);
    if (cached === 'skip') return keepOriginal();
    if (cached) return { ...cached, wasPacked: true };

    const mediaType = content.type || typeOf(file);
    if (mediaType === 'image/png' || mediaType === 'image/webp') {
      if (await hasAnimationChunks(content, mediaType)) {
        this.#remember(cacheKey, 'skip');
        return keepOriginal();
      }
    }

    this.#inFlight += 1;
    try {
      if (!(await this.#ensureReady())) return keepOriginal();
      const result = await this.#enqueue(content);
      // Do not remember transient failures or timeouts so a later backup can retry once healthy.
      if (!result) return keepOriginal();
      if (!isWorthKeeping(content.size, result.data.byteLength)) {
        this.#remember(cacheKey, 'skip');
        return keepOriginal();
      }
      const packed = new Blob([result.data], { type: avifType });
      if (!(await canDecodeAtSize(packed, result.width, result.height))) {
        this.#remember(cacheKey, 'skip');
        return keepOriginal();
      }
      const stored: StoredPhoto = { content: packed, checksum: await checksumOf(packed) };
      this.#remember(cacheKey, stored);
      return { ...stored, wasPacked: true };
    } catch {
      return keepOriginal();
    } finally {
      this.#inFlight -= 1;
      if (this.#inFlight === 0) {
        if (this.#warmupSettled === false) {
          this.#warmupLoad = undefined;
          this.#warmupSettled = undefined;
        }
        if (this.#batchTimer) {
          clearTimeout(this.#batchTimer);
          this.#batchTimer = undefined;
        }
        this.#batchWarmup = undefined;
      }
    }
  }

  // Loads the worker and WASM encoder once outside the per-photo encode timeout, bounded by
  // warmupWaitMs so a stalled network request never hangs a backup indefinitely. If the wait
  // expires, this backup falls back to originals while the download continues for next time.
  #ensureReady(): Promise<boolean> {
    if (this.#warmupSettled === true) return Promise.resolve(true);
    if (this.#warmupSettled === false) return Promise.resolve(false);
    if (this.#batchWarmup) return this.#batchWarmup;
    if (!this.#warmupLoad) {
      if (this.#idleTimer) {
        clearTimeout(this.#idleTimer);
        this.#idleTimer = undefined;
      }
      this.#warmupLoad = new Promise<boolean>((resolve) => {
        const slot = this.#findFreeSlot();
        if (!slot) {
          this.#warmupSettled = false;
          resolve(false);
          return;
        }
        const id = this.#nextId++;
        slot.jobId = id;
        this.#pending.set(id, {
          slot,
          finish: (result) => {
            if (slot.jobId === id) slot.jobId = undefined;
            const ok = result?.ready === true;
            this.#warmupSettled = ok;
            if (!ok && this.#inFlight === 0) {
              this.#warmupLoad = undefined;
              this.#warmupSettled = undefined;
            }
            this.#drain();
            this.#scheduleIdle();
            resolve(ok);
          },
        });
        const job: WarmupJob = {
          kind: 'warmup',
          id,
          baseUrl: document.baseURI,
          version,
        };
        slot.worker.postMessage(job);
      });
    }
    this.#batchWarmup = new Promise<boolean>((resolve) => {
      this.#batchTimer = setTimeout(() => {
        this.#batchTimer = undefined;
        resolve(false);
      }, warmupWaitMs);
      void this.#warmupLoad!.then((ok) => {
        if (this.#batchTimer) {
          clearTimeout(this.#batchTimer);
          this.#batchTimer = undefined;
        }
        resolve(ok);
      });
    });
    return this.#batchWarmup;
  }

  #remember(key: string, entry: CacheEntry): void {
    const previous = this.#cache.get(key);
    if (previous && previous !== 'skip') this.#cachedBytes -= previous.content.size;
    this.#cache.delete(key);
    if (entry !== 'skip') {
      if (entry.content.size > maxCacheBytes) return;
      while (this.#cachedBytes + entry.content.size > maxCacheBytes) {
        const oldest = [...this.#cache.entries()].find(([, value]) => value !== 'skip');
        if (!oldest) break;
        this.#cache.delete(oldest[0]);
        this.#cachedBytes -= (oldest[1] as StoredPhoto).content.size;
      }
      this.#cachedBytes += entry.content.size;
    }
    this.#cache.set(key, entry);
  }

  #enqueue(
    content: Blob,
  ): Promise<
    { readonly data: ArrayBuffer; readonly width: number; readonly height: number } | undefined
  > {
    return new Promise((resolve) => {
      if (this.#idleTimer) {
        clearTimeout(this.#idleTimer);
        this.#idleTimer = undefined;
      }
      this.#queue.push({ content, resolve });
      this.#drain();
    });
  }

  #drain(): void {
    // Decode one photo at a time so exact pixel counts update before starting the next slot.
    if (this.#isDecoding || this.#queue.length === 0) return;
    if (
      this.#activePixels >= maxActivePixels &&
      this.#slots.some((slot) => slot.jobId !== undefined)
    ) {
      return;
    }
    const slot = this.#findFreeSlot();
    if (!slot) return;
    const task = this.#queue.shift();
    if (!task) return;
    const id = this.#nextId++;
    slot.jobId = id;
    slot.pixels = 0;
    this.#isDecoding = true;
    void this.#runOnSlot(slot, id, task);
  }

  async #runOnSlot(slot: WorkerSlot, id: number, task: QueuedTask): Promise<void> {
    let decoded:
      | { readonly pixels: ArrayBuffer; readonly width: number; readonly height: number }
      | undefined;
    try {
      decoded = await decodeToPixels(task.content);
    } catch {
      decoded = undefined;
    } finally {
      this.#isDecoding = false;
    }
    if (!decoded || slot.retired) {
      if (slot.jobId === id) slot.jobId = undefined;
      task.resolve(undefined);
      this.#drain();
      this.#scheduleIdle();
      return;
    }

    const pixelCount = decoded.width * decoded.height;
    slot.pixels = pixelCount;
    this.#activePixels += pixelCount;

    const encodedPromise = new Promise<ArrayBuffer | undefined>((resolve) => {
      slot.timer = setTimeout(() => {
        this.#pending.delete(id);
        this.#retireSlot(slot);
        resolve(undefined);
      }, jobTimeoutMs);
      this.#pending.set(id, {
        slot,
        finish: (result) => {
          if (slot.timer) {
            clearTimeout(slot.timer);
            slot.timer = undefined;
          }
          resolve(result?.encoded);
        },
      });
      const job: EncodeJob = {
        kind: 'encode',
        id,
        baseUrl: document.baseURI,
        version,
        pixels: decoded.pixels,
        width: decoded.width,
        height: decoded.height,
      };
      slot.worker.postMessage(job, [job.pixels]);
    });

    // Feed the next worker slot immediately if pixel budget remains.
    this.#drain();

    const encoded = await encodedPromise;

    this.#activePixels = Math.max(0, this.#activePixels - pixelCount);
    slot.pixels = 0;
    if (slot.jobId === id) slot.jobId = undefined;
    task.resolve(
      encoded ? { data: encoded, width: decoded.width, height: decoded.height } : undefined,
    );
    this.#drain();
    this.#scheduleIdle();
  }

  #findFreeSlot(): WorkerSlot | undefined {
    const free = this.#slots.find((slot) => slot.jobId === undefined && !slot.retired);
    if (free) return free;
    const limit = Math.max(1, Math.min(maxWorkers, navigator.hardwareConcurrency || 2));
    if (this.#slots.length >= limit) return undefined;
    const worker = new Worker(new URL('./packer.worker', import.meta.url), { type: 'module' });
    const slot: WorkerSlot = {
      worker,
      jobId: undefined,
      pixels: 0,
      retired: false,
      timer: undefined,
    };
    worker.onmessage = ({ data }: MessageEvent<PackResult>) => {
      const entry = this.#pending.get(data.id);
      if (!entry) return;
      this.#pending.delete(data.id);
      // Replace the worker if WASM reported an error so a corrupted heap is never reused.
      if (data.error) this.#retireSlot(slot);
      entry.finish(data);
    };
    worker.onerror = () => {
      const activeId = slot.jobId;
      this.#retireSlot(slot);
      if (activeId !== undefined) {
        const entry = this.#pending.get(activeId);
        this.#pending.delete(activeId);
        entry?.finish(undefined);
      }
    };
    this.#slots.push(slot);
    return slot;
  }

  #retireSlot(slot: WorkerSlot): void {
    slot.retired = true;
    if (slot.timer) {
      clearTimeout(slot.timer);
      slot.timer = undefined;
    }
    const index = this.#slots.indexOf(slot);
    if (index >= 0) this.#slots.splice(index, 1);
    slot.worker.terminate();
  }

  #scheduleIdle(): void {
    if (this.#pending.size > 0 || this.#queue.length > 0) return;
    if (this.#slots.some((slot) => slot.jobId !== undefined)) return;
    this.#idleTimer = setTimeout(() => this.#terminateAll(), workerIdleMs);
  }

  #terminateAll(): void {
    if (this.#idleTimer) {
      clearTimeout(this.#idleTimer);
      this.#idleTimer = undefined;
    }
    if (this.#batchTimer) {
      clearTimeout(this.#batchTimer);
      this.#batchTimer = undefined;
    }
    this.#warmupLoad = undefined;
    this.#warmupSettled = undefined;
    this.#batchWarmup = undefined;
    while (this.#slots.length > 0) this.#retireSlot(this.#slots[0]);
  }
}
