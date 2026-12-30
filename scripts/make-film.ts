import { type Browser, type BrowserContext, type Page, chromium } from '@playwright/test';
import { execFile } from 'node:child_process';
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { filmFolder } from '../src/app/film/constants.ts';
import { type FilmLanguage, words } from './film/words.ts';

const run = promisify(execFile);
const root = join(import.meta.dirname, '..');
const site = join(root, 'dist/aner/browser');
const stage = join(import.meta.dirname, 'film');
const framesPerSecond = 30;
const lengthSeconds = 60;
const cameras = 4;

// The wide film is for the front page, where it has to arrive quickly. The tall one is for posts,
// and the places it is posted to pack it again.
const shapes = {
  wide: { width: 960, height: 540, encoding: '-vf scale=1600:-2:FROM -crf 27 -b:a 96k' },
  tall: { width: 540, height: 675, encoding: '-vf scale=FROM -crf 19 -b:a 192k' },
};
const colors = 'out_color_matrix=bt709:out_range=tv';

type Shape = keyof typeof shapes;

const { values } = parseArgs({
  options: {
    address: { type: 'string', default: 'http://127.0.0.1:4173/' },
    shape: { type: 'string', default: 'wide' },
    output: { type: 'string', default: join(root, 'public', filmFolder) },
    stills: { type: 'string' },
  },
});
const shape = values.shape as Shape;

const [font = ''] = globSync('media/familjen-grotesk-latin-wght-normal-*.woff2', { cwd: site });
const stageFiles: Readonly<Record<string, readonly [string, () => string | Buffer]>> = {
  'stage.html': ['text/html', () => readFileSync(join(stage, 'stage.html'))],
  'stage.css': ['text/css', () => readFileSync(join(stage, 'stage.css'))],
  'font.woff2': ['font/woff2', () => readFileSync(join(site, font))],
  'stage.js': [
    'text/javascript',
    () => stripTypeScriptTypes(readFileSync(join(stage, 'stage.ts'), 'utf8')),
  ],
};

const openTree = async (context: BrowserContext, example: string): Promise<string> => {
  const page = await context.newPage();
  await page.goto(`${values.address}#/example/${example}`);
  await page.locator('app-chart-card').first().waitFor();
  await page.locator('app-save-status', { hasText: /Saved|Gemt/ }).waitFor();
  const [tree = ''] = /tree\/[^/]+/.exec(page.url()) ?? [];
  await page.close();
  return tree;
};

const openStage = async (context: BrowserContext, film: object): Promise<Page> => {
  const page = await context.newPage();
  const failure = new Promise<never>((_, reject) => page.on('pageerror', reject));
  await page.addInitScript((film) => Object.assign(window, { film }), film);
  await page.goto(`${values.address}film-stage/stage.html`);
  await Promise.race([page.waitForFunction(() => window.isReady), failure]);
  return page;
};

const openContext = async (browser: Browser, language: FilmLanguage): Promise<BrowserContext> => {
  const { width, height } = shapes[shape];
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    locale: words[language].locale,
    colorScheme: 'light',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  await context.route('**/film-stage/*', (route) => {
    const [contentType, read] = stageFiles[route.request().url().split('/').at(-1) ?? ''] ?? [];
    return read ? route.fulfill({ contentType, body: read() }) : route.abort();
  });
  return context;
};

const capture = async (page: Page, time: number, file: string): Promise<void> => {
  await page.evaluate((time) => window.seek(time), time);
  await page.screenshot({ path: file, type: 'jpeg', quality: 97 });
};

const makeFilm = async (
  browser: Browser,
  language: FilmLanguage,
  music: Promise<string>,
): Promise<void> => {
  const context = await openContext(browser, language);
  const film = {
    words: words[language],
    linden: await openTree(context, 'linden'),
    large: await openTree(context, 'ravnsmark'),
  };
  if (values.stills) {
    const page = await openStage(context, film);
    const folder = join(values.output, language);
    mkdirSync(folder, { recursive: true });
    for (const time of values.stills.split(',').map(Number)) {
      await capture(page, time, join(folder, `${time.toFixed(2).padStart(5, '0')}.jpg`));
    }
    return context.close();
  }
  const folder = mkdtempSync(join(tmpdir(), 'aner-film-'));
  const frames = lengthSeconds * framesPerSecond;
  await Promise.all(
    Array.from({ length: cameras }, async (_, camera) => {
      const page = await openStage(context, film);
      for (let frame = camera; frame < frames; frame += cameras) {
        const file = join(folder, `${String(frame).padStart(5, '0')}.jpg`);
        await capture(page, frame / framesPerSecond, file);
      }
    }),
  );
  await context.close();
  const settings =
    `-y -v error -framerate ${framesPerSecond} -i ${folder}/%05d.jpg -i ${await music} ` +
    `${shapes[shape].encoding.replace('FROM', colors)} -c:v libx264 -preset slow -tune animation ` +
    '-pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 ' +
    '-c:a aac -shortest -movflags +faststart';
  mkdirSync(values.output, { recursive: true });
  await run('ffmpeg', [...settings.split(' '), join(values.output, `${language}.mp4`)]);
  rmSync(folder, { recursive: true });
};

const makeMusic = async (): Promise<string> => {
  const file = join(tmpdir(), 'aner-film-music.wav');
  await run(process.execPath, [join(stage, 'make-music.ts'), file]);
  return file;
};

const music = values.stills ? Promise.resolve('') : makeMusic();
const browser = await chromium.launch({ channel: 'chromium' });
await Promise.all(
  (Object.keys(words) as FilmLanguage[]).map((language) => makeFilm(browser, language, music)),
);
await browser.close();
