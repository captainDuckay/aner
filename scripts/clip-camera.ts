import type { Locator, Page } from '@playwright/test';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const framesPerSecond = 20;

// The same size and look for every recording in the guide.
export const clipContext = {
  viewport: { width: 1080, height: 675 },
  deviceScaleFactor: 1500 / 1080,
  colorScheme: 'light',
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
} as const;

// Browsers draw no pointer in a picture, so this one is drawn above everything, also above dialogs.
export const addPointer = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const layer = document.createElement('div');
    layer.popover = 'manual';
    layer.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;pointer-events:none;overflow:hidden';
    layer.innerHTML =
      '<div style="position:absolute;width:44px;height:44px;margin:-22px;border-radius:50%;background:rgb(47 120 240/40%)"></div><svg width="26" height="30" viewBox="0 0 26 30" style="position:absolute;margin:-2px"><path d="M2 2 L2 23 L7.5 18 L11.3 27 L15.3 25.3 L11.5 16.6 L19 16.3 Z" fill="#111" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    document.body.append(layer);
    const parts = [...layer.children] as HTMLElement[];
    let dialogs = -1;
    window.movePointer = (x, y, sincePress) => {
      const open = document.querySelectorAll('dialog[open]').length;
      if (open !== dialogs) {
        layer.hidePopover();
        layer.showPopover();
        dialogs = open;
      }
      for (const { style } of parts) Object.assign(style, { left: `${x}px`, top: `${y}px` });
      parts[0].style.opacity = String(Math.max(0, 1 - sincePress));
      parts[0].style.scale = String(0.4 + Math.min(1, sincePress) * 0.9);
    };
  });

const ease = (time: number): number => (time < 0.5 ? 4 * time ** 3 : 1 - (2 - 2 * time) ** 3 / 2);

export interface Point {
  readonly x: number;
  readonly y: number;
}

export class Camera {
  #count = 0;
  #pressedAt = -framesPerSecond;
  #pointer: Point = { x: 700, y: 560 };
  readonly #page: Page;
  readonly #folder: string;

  constructor(page: Page, folder: string) {
    this.#page = page;
    this.#folder = folder;
  }

  async hold(seconds: number): Promise<void> {
    for (let frame = 0; frame < seconds * framesPerSecond; frame++) await this.#shoot();
  }

  async glide(to: Point, seconds: number): Promise<void> {
    const from = this.#pointer;
    const frames = Math.round(seconds * framesPerSecond);
    for (let frame = 1; frame <= frames; frame++) {
      const part = ease(frame / frames);
      this.#pointer = {
        x: from.x + (to.x - from.x) * part,
        y: from.y + (to.y - from.y) * part,
      };
      await this.#page.mouse.move(this.#pointer.x, this.#pointer.y);
      await this.#shoot();
    }
  }

  // Goes through all the places at an even pace, as a hand does.
  async trace(places: readonly Point[], seconds: number): Promise<void> {
    const frames = Math.round(seconds * framesPerSecond);
    for (let frame = 1; frame <= frames; frame++) {
      const along = (frame / frames) * (places.length - 1);
      const index = Math.min(Math.floor(along), places.length - 2);
      const [from, to] = [places[index], places[index + 1]];
      this.#pointer = {
        x: from.x + (to.x - from.x) * (along - index),
        y: from.y + (to.y - from.y) * (along - index),
      };
      await this.#page.mouse.move(this.#pointer.x, this.#pointer.y);
      await this.#shoot();
    }
  }

  async press(target: Locator, seconds = 0.8): Promise<void> {
    await target.waitFor();
    await this.glide(await this.pointIn(target, 0.5, 0.5), seconds);
    await this.hold(0.1);
    this.#pressedAt = this.#count;
    await this.#page.mouse.down();
    await this.#page.mouse.up();
  }

  async turnWheel(total: number, seconds: number): Promise<void> {
    const frames = Math.round(seconds * framesPerSecond);
    for (let frame = 1; frame <= frames; frame++) {
      await this.#page.mouse.wheel(0, total * (ease(frame / frames) - ease((frame - 1) / frames)));
      await this.#shoot();
    }
  }

  async pointIn(target: Locator, x: number, y: number): Promise<Point> {
    const box = await target.boundingBox();
    if (!box) throw new Error('There is nothing to point at');
    return { x: box.x + box.width * x, y: box.y + box.height * y };
  }

  async #shoot(): Promise<void> {
    const sincePress = (this.#count - this.#pressedAt) / (framesPerSecond / 2);
    await this.#page.evaluate(([x, y, sincePress]) => window.movePointer(x, y, sincePress), [
      this.#pointer.x,
      this.#pointer.y,
      sincePress,
    ] as const);
    const file = `${String(this.#count++).padStart(5, '0')}.jpg`;
    await this.#page.screenshot({ path: join(this.#folder, file), type: 'jpeg', quality: 95 });
  }
}

// A moving picture, because the pages to read have no code to fetch a film with.
export const writeClip = async (folder: string, path: string): Promise<void> => {
  const settings =
    `-y -v error -framerate ${framesPerSecond} -i ${folder}/%05d.jpg ` +
    '-vf scale=1200:750:flags=lanczos:out_color_matrix=bt709:out_range=tv -c:v libsvtav1 ' +
    '-preset 4 -crf 40 -g 400 -pix_fmt yuv420p -loop 0 -f avif';
  await run('ffmpeg', [...settings.split(' '), path]);
};

declare global {
  interface Window {
    movePointer: (x: number, y: number, sincePress: number) => void;
  }
}
