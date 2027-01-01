import { type Browser, type Locator, type Page, chromium } from '@playwright/test';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { toWebp } from './webp.ts';

const run = promisify(execFile);
const root = join(import.meta.dirname, '..');
const framesPerSecond = 20;
const pageCount = 465;
const highlightedPage = 205;
const { values } = parseArgs({
  options: { address: { type: 'string', default: 'http://127.0.0.1:4173/' } },
});

// The register is invented, and so is everybody in it. Christen and his parents are in the example.
const registers = {
  en: {
    locale: 'en-GB',
    file: 'Parish register, Varde.pdf',
    heading: 'Baptisms',
    columns: ['No.', 'Born', 'Name of the child', 'Father and mother'],
    months: 'January February March April May June July August September October November December',
    jobs: 'smallholder farmer weaver carpenter fisherman labourer tailor miller',
    parents: '{father}, {job}, and wife {mother}, of {place}',
    farmer: 'farmer',
    day: '{day} {month}',
    note: 'Invented register for Aner. Nobody in it is real.',
  },
  da: {
    locale: 'da-DK',
    file: 'Kirkebog, Varde.pdf',
    heading: 'Døbte',
    columns: ['Nr.', 'Født', 'Barnets navn', 'Forældre'],
    months: 'januar februar marts april maj juni juli august september oktober november december',
    jobs: 'husmand gårdmand væver tømrer fisker arbejdsmand skrædder møller',
    parents: '{father}, {job}, og hustru {mother}, i {place}',
    farmer: 'gårdmand',
    day: '{day}. {month}',
    note: 'Opdigtet kirkebog til Aner. Ingen i den findes.',
  },
};
type Language = keyof typeof registers;

const men = 'Niels Hans Jens Anders Søren Mads Laust Thomas Iver Poul'.split(' ');
const women = 'Maren Karen Ane Kirstine Mette Else Johanne Birthe Sidsel Dorthe'.split(' ');
const surnames =
  'Nissen Thuesen Lauridsen Hansen Iversen Madsen Gregersen Terkelsen Jepsen Thomsen'.split(' ');
const places = 'Varde Orten Janderup Billum Sig'.split(' ');
const entriesOnPage = 7;

const registerStyles = `
  @page { size: 210mm 297mm; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #2c2118; }
  section { position: relative; height: 296.9mm; padding: 13mm 12mm; background: #f1e6cd; font: 11pt 'Hoefler Text', Georgia, serif; break-after: page; }
  header { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 3mm; border-bottom: 2px solid #5b4632; font-size: 17pt; }
  table { width: 100%; margin-top: 5mm; border-collapse: collapse; table-layout: fixed; }
  th { padding: 1.6mm; border: 1px solid #8a7459; font-size: 9.5pt; font-style: italic; font-weight: 400; text-align: left; }
  td { height: 29.5mm; padding: 2mm; border: 1px solid #a8947a; color: #2b2233; font: 15.5pt / 1.22 'Snell Roundhand', cursive; vertical-align: top; }
  th:nth-child(1) { width: 11mm; } th:nth-child(2) { width: 33mm; } th:nth-child(3) { width: 42mm; }
  footer { position: absolute; inset: auto 0 6mm; color: #8a7459; font-size: 8.5pt; text-align: center; }
`;

const fill = (text: string, words: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (_, name: string) => String(words[name]));

const writeRegister = (language: Language): string => {
  const words = registers[language];
  const months = words.months.split(' ');
  const jobs = words.jobs.split(' ');
  let seed = 7;
  const pick = (names: readonly string[]): string => {
    seed = (seed * 48_271) % 2_147_483_647;
    return names[seed % names.length];
  };
  const pages = Array.from({ length: pageCount }, (_, index) => {
    const isHighlighted = index + 1 === highlightedPage;
    const year = isHighlighted ? 1898 : 1880 + Math.floor(index / 12);
    const number = isHighlighted ? 12 : (index % 12) + 1;
    const month = months[isHighlighted ? 3 : index % 12];
    const rows = Array.from({ length: entriesOnPage }, (_, row) => {
      const isChristen = isHighlighted && row === 2;
      const names = pick(['men', 'women']) === 'men' ? men : women;
      const parents = isChristen
        ? { father: 'Peder Linden', job: words.farmer, mother: 'Ane Bertelsen', place: 'Varde' }
        : {
            father: `${pick(men)} ${pick(surnames)}`,
            job: pick(jobs),
            mother: `${pick(women)} ${pick(surnames)}`,
            place: pick(places),
          };
      // The second of April is the third entry on the page, and the days go on from there.
      const day = isHighlighted ? [1, 1, 2, 9, 15, 21, 27][row] : row * 4 + 2;
      return [
        (number - 1) * entriesOnPage + row + 1,
        `${fill(words.day, { day, month })}<br>${year}`,
        isChristen ? 'Christen' : `${pick(names)} ${pick(names)}`,
        fill(words.parents, parents),
      ];
    });
    const cells = rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`);
    return `<section>
      <header><span>${words.heading}, ${year}</span><span>${number}</span></header>
      <table><tr>${words.columns.map((column) => `<th>${column}</th>`).join('')}</tr>${cells.join('')}</table>
      <footer>${words.note}</footer>
    </section>`;
  });
  return `<!doctype html><meta charset="utf-8"><style>${registerStyles}</style>${pages.join('')}`;
};

const printRegister = async (browser: Browser, language: Language, path: string) => {
  const page = await browser.newPage();
  await page.setContent(writeRegister(language));
  await page.pdf({ path, preferCSSPageSize: true, printBackground: true });
  await page.close();
};

// Browsers draw no pointer in a picture, so this one is drawn above everything, also above dialogs.
const addPointer = (page: Page): Promise<void> =>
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

interface Point {
  readonly x: number;
  readonly y: number;
}

class Camera {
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

const makeClip = async (browser: Browser, language: Language): Promise<void> => {
  const { locale, file } = registers[language];
  const texts = JSON.parse(
    readFileSync(join(root, `src/translations/${language}.json`), 'utf8'),
  ) as Record<string, Record<string, string>>;
  const folder = mkdtempSync(join(tmpdir(), 'aner-clip-'));
  const register = join(folder, file);
  const pictures = join(root, 'public/pictures', language);
  await printRegister(browser, language, register);

  const context = await browser.newContext({
    viewport: { width: 1080, height: 675 },
    deviceScaleFactor: 1500 / 1080,
    locale,
    colorScheme: 'light',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  page.on('filechooser', (chooser) => void chooser.setFiles(register));
  const takeStill = async (name: string): Promise<void> => {
    const picture = await page.screenshot();
    writeFileSync(join(pictures, `${name}.webp`), await toWebp(page, picture));
    writeFileSync(join(pictures, `${name}-small.webp`), await toWebp(page, picture, 900));
  };
  await page.goto(`${values.address}#/example`);
  await page.locator('app-chart-card').first().waitFor();
  const [tree = ''] = /tree\/[^/]+/.exec(page.url()) ?? [];
  await page.goto(`${values.address}#/${tree}/person/I8`);
  const note = page.locator('details[app-source-note]').first();
  await note.waitFor();
  await addPointer(page);

  const camera = new Camera(page, folder);
  await camera.glide({ x: 700, y: 560 }, 1);
  await camera.turnWheel(((await note.boundingBox())?.y ?? 0) - 240, 1.1);
  await camera.press(note.locator('summary .title'));
  await camera.hold(0.6);
  await camera.press(note.getByRole('button', { name: texts['keepCopy']['keep'] }));
  const copy = note.locator('li[app-source-copy] button.picture');
  await copy.waitFor();
  await camera.hold(1.1);

  await camera.press(copy);
  const viewer = page.locator('dialog[app-copy-viewer]');
  const paper = viewer.locator('app-copy-page');
  await viewer.locator('canvas').waitFor();
  await camera.hold(1.1);
  await camera.press(viewer.getByRole('spinbutton'));
  await page.keyboard.press('ControlOrMeta+a');
  await camera.hold(0.25);
  for (const digit of String(highlightedPage)) {
    await page.keyboard.type(digit);
    await camera.hold(0.2);
  }
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await camera.hold(1);
  await camera.glide(await camera.pointIn(paper, 0.5, 0.36), 0.7);
  await page.keyboard.down('Control');
  await camera.turnWheel(-60, 1);
  await page.keyboard.up('Control');
  await page.waitForTimeout(400);
  await camera.hold(0.5);

  const draw = async (tool: string, start: Point, end: Point, seconds: number): Promise<void> => {
    await camera.press(viewer.getByRole('button', { name: texts['highlightTools'][tool] }).first());
    await camera.hold(0.3);
    await camera.glide(await camera.pointIn(paper, start.x, start.y), 0.8);
    await page.mouse.down();
    await camera.glide(await camera.pointIn(paper, end.x, end.y), seconds);
    await camera.hold(0.15);
    await page.mouse.up();
  };
  await draw('box', { x: 0.05, y: 0.3105 }, { x: 0.95, y: 0.4175 }, 1.3);
  await camera.hold(1);
  await draw('circle', { x: 0.255, y: 0.3155 }, { x: 0.39, y: 0.3495 }, 0.9);
  await camera.hold(1.3);
  await camera.press(viewer.getByRole('button', { name: texts['common']['close'] }));
  await camera.glide(await camera.pointIn(copy, 4.7, 0.6), 0.9);
  await camera.hold(1.5);
  await takeStill('highlight-in-source');
  await camera.press(copy);
  await viewer.locator('canvas').waitFor();
  await camera.hold(0.4);
  await camera.glide({ x: 940, y: 520 }, 0.8);
  await camera.hold(2.5);
  await page.evaluate(() => window.movePointer(-100, -100, 1));
  await takeStill('highlight');
  await context.close();

  const settings =
    `-y -v error -framerate ${framesPerSecond} -i ${folder}/%05d.jpg ` +
    '-vf scale=1200:750:flags=lanczos:out_color_matrix=bt709:out_range=tv -c:v libsvtav1 ' +
    '-preset 4 -crf 40 -g 400 -pix_fmt yuv420p -loop 0 -f avif';
  await run('ffmpeg', [...settings.split(' '), join(pictures, 'highlight-clip.avif')]);
  rmSync(folder, { recursive: true });
};

declare global {
  interface Window {
    movePointer: (x: number, y: number, sincePress: number) => void;
  }
}

const browser = await chromium.launch();
await Promise.all([makeClip(browser, 'en'), makeClip(browser, 'da')]);
await browser.close();
