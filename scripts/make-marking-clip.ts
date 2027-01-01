import { type Browser, type Page, chromium } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { Camera, type Point, addPointer, clipContext, writeClip } from './clip-camera.ts';
import { toWebp } from './webp.ts';

const root = join(import.meta.dirname, '..');
const { values } = parseArgs({
  options: { address: { type: 'string', default: 'http://127.0.0.1:4173/' } },
});

// The page is invented. Christen and his parents are in the example, and he died on that day.
const pages = {
  en: {
    locale: 'en-GB',
    file: 'Parish register, Varde 1832.png',
    margin: ['† 11/12', '1901'],
    rows: [
      'On Sunday the 15th of July was baptised in Varde Church',
      'Maren, daughter of Jens Thuesen, weaver, and wife Else',
      'Hansdatter, of Orten. Godparents: Laust Terkelsen and',
      'Iver Madsen, both of Janderup.',
      'On Sunday the 29th of July was baptised Christen, son of',
      'Peder Christensen, farmer in Varde, and wife Anne',
      'Pedersdatter, born the 21st of July. Godparents: Niels',
      'Gregersen, Søren Lauridsen and the girl Karen Iversdatter.',
      'On the 2nd of August was buried Anders Hansen, labourer,',
      'of Billum, aged 71 years.',
    ],
    child: 'Christen, son of',
    parents: 'Peder Christensen, farmer in Varde, and wife Anne',
    birth: 'born the 21st of July',
  },
  da: {
    locale: 'da-DK',
    file: 'Kirkebog, Varde 1832.png',
    margin: ['† 11/12', '1901'],
    rows: [
      'Søndagen den 15. Juli blev døbt i Varde Kirke Maren,',
      'Datter af Jens Thuesen, Væver, og Hustru Else Hansdatter',
      'i Orten. Faddere: Laust Terkelsen og Iver Madsen,',
      'begge af Janderup.',
      'Søndagen den 29. Juli blev døbt Christen, Søn af',
      'Peder Christensen, Gaardmand i Varde, og Hustru Anne',
      'Pedersdatter, født den 21. Juli. Faddere: Niels Gregersen,',
      'Søren Lauridsen og Pigen Karen Iversdatter.',
      'Den 2. August blev begravet Anders Hansen, Arbejdsmand',
      'af Billum, 71 Aar gammel.',
    ],
    child: 'Christen, Søn af',
    parents: 'Peder Christensen, Gaardmand i Varde, og Hustru Anne',
    birth: 'født den 21. Juli',
  },
};
type Language = keyof typeof pages;
type Words = (typeof pages)[Language];

interface DrawnPage {
  readonly picture: string;
  readonly child: readonly Point[];
  readonly parents: readonly Point[];
  readonly birth: readonly Point[];
  readonly margin: Point;
}

// Writes the page flat, and then bends it column by column, as a thick book does near its spine.
const drawPage = (page: Page, words: Words): Promise<DrawnPage> =>
  page.evaluate(
    ({ rows, margin, child, parents, birth }) => {
      const [width, height] = [1800, 1180];
      const [left, top, rowHeight] = [270, 190, 92];
      const create = () =>
        Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
      const [flat, bent] = [create(), create()];
      if (!flat || !bent) throw new Error('There is nothing to draw on');
      const bendAt = (x: number) =>
        95 * Math.exp(-x / 330) - 0.035 * x + 17 * Math.sin((x / width) * 2 * Math.PI);
      const writing = "56px 'Snell Roundhand', cursive";

      let seed = 11;
      const roll = () => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647;
      flat.fillStyle = '#2f2530';
      flat.font = writing;
      rows.forEach((row, index) => flat.fillText(row, left, top + index * rowHeight));
      flat.font = "42px 'Snell Roundhand', cursive";
      margin.forEach((line, index) =>
        flat.fillText(line, 76, top + 4 * rowHeight - 62 + index * 46),
      );

      bent.fillStyle = '#eadfc4';
      bent.fillRect(0, 0, width, height);
      for (let spot = 0; spot < 2600; spot += 1) {
        bent.fillStyle = roll() < 0.5 ? 'rgb(120 90 40 / 3%)' : 'rgb(255 250 235 / 6%)';
        bent.beginPath();
        bent.arc(roll() * width, roll() * height, 4 + roll() * 34, 0, 2 * Math.PI);
        bent.fill();
      }
      for (let x = 0; x < width; x += 1)
        bent.drawImage(flat.canvas, x, 0, 1, height, x, bendAt(x), 1, height);
      const shadow = bent.createLinearGradient(0, 0, width, 0);
      shadow.addColorStop(0, 'rgb(40 25 10 / 62%)');
      shadow.addColorStop(0.05, 'rgb(60 40 15 / 24%)');
      shadow.addColorStop(0.16, 'rgb(60 40 15 / 4%)');
      shadow.addColorStop(0.8, 'rgb(60 40 15 / 0%)');
      shadow.addColorStop(1, 'rgb(60 40 15 / 20%)');
      bent.fillStyle = shadow;
      bent.fillRect(0, 0, width, height);

      flat.font = writing;
      // A hand that is never quite where it should be, along some of the words in a row.
      const along = (text: string, above: number) => {
        const row = rows.findIndex((written) => written.includes(text));
        const before = rows[row].slice(0, rows[row].indexOf(text));
        const from = left + flat.measureText(before).width - 8;
        const length = flat.measureText(text).width + 16;
        return Array.from({ length: 24 }, (_, step) => {
          const x = from + (length * step) / 23;
          const y = top + row * rowHeight + bendAt(x) - above + 7 * Math.sin(step * 0.9);
          return { x: x / width, y: y / height };
        });
      };
      return {
        picture: bent.canvas.toDataURL('image/png').split(',')[1],
        child: along(child, 14),
        parents: along(parents, 14),
        birth: along(birth, -14),
        margin: { x: 130 / width, y: (top + 4 * rowHeight + 2 + bendAt(130)) / height },
      };
    },
    { ...words },
  );

const makeClip = async (browser: Browser, language: Language): Promise<void> => {
  const words = pages[language];
  const texts = JSON.parse(
    readFileSync(join(root, `src/translations/${language}.json`), 'utf8'),
  ) as Record<string, Record<string, string>>;
  const folder = mkdtempSync(join(tmpdir(), 'aner-clip-'));
  const pictures = join(root, 'public/pictures', language);
  const context = await browser.newContext({ ...clipContext, locale: words.locale });
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  const drawn = await drawPage(page, words);
  const register = join(folder, words.file);
  writeFileSync(register, Buffer.from(drawn.picture, 'base64'));
  page.on('filechooser', (chooser) => void chooser.setFiles(register));
  const takeStill = async (name: string): Promise<void> => {
    await page.evaluate(() => window.movePointer(-100, -100, 1));
    const picture = await page.screenshot();
    writeFileSync(join(pictures, `${name}.webp`), await toWebp(page, picture));
    writeFileSync(join(pictures, `${name}-small.webp`), await toWebp(page, picture, 900));
  };

  await page.goto(`${values.address}#/example`);
  await page.locator('app-chart-card').first().waitFor();
  const [tree = ''] = /tree\/[^/]+/.exec(page.url()) ?? [];
  await page.goto(`${values.address}#/${tree}/person/I32`);
  const note = page.locator('details[app-source-note]').first();
  await note.locator('summary .title').click();
  await note.getByRole('button', { name: texts['keepCopy']['keep'] }).click();
  await note.locator('li[app-source-copy] button.picture').click();
  const viewer = page.locator('dialog[app-copy-viewer]');
  const paper = viewer.locator('app-copy-page');
  await paper.locator('img').waitFor();
  await viewer.getByRole('button', { name: texts['highlightDetails']['details'] }).click();
  await page.waitForTimeout(600);
  await addPointer(page);

  const camera = new Camera(page, folder);
  await camera.glide({ x: 560, y: 470 }, 0.8);
  const choose = async (tool: string): Promise<void> => {
    await camera.press(
      viewer.getByRole('button', { name: texts['highlightTools'][tool], exact: true }),
    );
    await camera.hold(0.3);
  };
  const follow = async (stroke: readonly Point[], seconds: number): Promise<void> => {
    const places = await Promise.all(stroke.map(({ x, y }) => camera.pointIn(paper, x, y)));
    await camera.glide(places[0], 0.7);
    await page.mouse.down();
    await camera.trace(places, seconds);
    await camera.hold(0.15);
    await page.mouse.up();
  };
  await choose('highlighter');
  await follow(drawn.child, 0.9);
  await camera.hold(0.7);
  await choose('highlighter');
  await follow(drawn.parents, 1.7);
  await camera.hold(1);
  await choose('underline');
  await follow(drawn.birth, 1);
  await camera.hold(0.9);
  await choose('arrow');
  await follow([{ x: drawn.margin.x + 0.01, y: drawn.margin.y + 0.2 }, drawn.margin], 0.9);
  await camera.hold(1.2);
  await takeStill('marks');

  const slider = viewer.getByRole('slider', { name: texts['highlightDetails']['transparency'] });
  await camera.glide(await camera.pointIn(slider, 0.03, 0.5), 0.9);
  await page.mouse.down();
  await camera.glide(await camera.pointIn(slider, 0.97, 0.5), 1.3);
  await camera.hold(0.8);
  await camera.glide(await camera.pointIn(slider, 0.03, 0.5), 1.1);
  await page.mouse.up();
  await camera.glide({ x: 560, y: 590 }, 0.8);
  await camera.hold(2);

  // Opened again, nothing is selected, so there are no dots on the lines.
  await viewer.getByRole('button', { name: texts['common']['close'] }).click();
  await note.locator('li[app-source-copy] button.picture').click();
  await paper.locator('img').waitFor();
  await page.waitForTimeout(600);
  const middle = drawn.birth[11];
  await page.mouse.move(
    ...(Object.values(await camera.pointIn(paper, middle.x, middle.y)) as [number, number]),
  );
  await page.keyboard.down('Control');
  for (let turn = 0; turn < 2; turn += 1) await page.mouse.wheel(0, -12);
  await page.keyboard.up('Control');
  await page.waitForTimeout(600);
  await takeStill('marks-close');
  await context.close();
  await writeClip(folder, join(pictures, 'marks-clip.avif'));
  rmSync(folder, { recursive: true });
};

const browser = await chromium.launch();
await Promise.all([makeClip(browser, 'en'), makeClip(browser, 'da')]);
await browser.close();
