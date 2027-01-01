import { type Browser, chromium } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { printedCharts } from '../src/app/cousin-chart/constants.ts';
import { toWebp } from './webp.ts';

const site = 'http://127.0.0.1:4173/';
const root = join(import.meta.dirname, '..');
const views = {
  tree: 'hourglass/start',
  fan: 'fan/start',
  places: 'places/start',
  'life-story': 'person/I8',
  'time-and-place': 'times/I8',
  'next-steps': 'next/start',
  'family-book': 'book/start',
  sources: 'sources/start',
};
const languages = {
  en: { locale: 'en-GB', promise: 'Free, with no account. Your family never leaves your device.' },
  da: { locale: 'da-DK', promise: 'Gratis og uden konto. Din familie forlader aldrig din enhed.' },
};
const previewStyles = `
  app-about, app-open-choices, app-fan-preview span, app-home > header button { display: none !important; }
  app-home { position: relative; height: 630px; overflow: hidden; }
  app-home > header { position: absolute; bottom: 60px; left: 72px; padding: 0 !important; font-size: 30px !important; }
  app-home > main { height: 630px; max-width: none !important; padding: 0 0 0 72px !important; }
  .opening { grid-template-columns: 500px 1fr !important; gap: 20px !important; align-items: start !important; height: 630px; }
  [app-introduction] { padding-top: 84px; }
  h1 { font-size: 84px !important; }
  [app-introduction] p { max-width: none !important; margin-top: 30px !important; font-size: 27px !important; line-height: 1.4; }
  .fan { width: 760px; height: 700px; margin: 46px 0 0 -40px; aspect-ratio: auto !important; }
`;

type Language = keyof typeof languages;

const takeViews = async (browser: Browser, language: Language): Promise<void> => {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 750 },
    deviceScaleFactor: 1.25,
    locale: languages[language].locale,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.goto(`${site}#/example`);
  await page.locator('app-chart-card').first().waitFor();
  const tree = /tree\/[^/]+/.exec(page.url())?.[0];
  const folder = join(root, 'public/pictures', language);
  mkdirSync(folder, { recursive: true });
  for (const [name, view] of Object.entries(views)) {
    await page.goto(`${site}#/${tree}/${view}`);
    await page.waitForLoadState('networkidle');
    if (name === 'time-and-place') {
      const behind = page.locator('app-chapter-picture img').first();
      await behind.evaluate((image) => (image as HTMLImageElement).decode());
    }
    const picture = await page.screenshot();
    writeFileSync(join(folder, `${name}.webp`), await toWebp(page, picture));
    writeFileSync(join(folder, `${name}-small.webp`), await toWebp(page, picture, 900));
    const inReadme = join(root, 'docs', `${name}.png`);
    if (language === 'en' && existsSync(inReadme)) writeFileSync(inReadme, picture);
  }
  await context.close();
};

const takePreview = async (browser: Browser, language: Language): Promise<void> => {
  const { locale, promise } = languages[language];
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, locale });
  const page = await context.newPage();
  await page.goto(site);
  await page.waitForLoadState('networkidle');
  await page.addStyleTag({ content: previewStyles });
  await page.locator('[app-logo]').evaluate((logo) => logo.lastChild?.replaceWith('aner.app'));
  await page
    .locator('[app-introduction] p')
    .first()
    .evaluate((text, words) => (text.textContent = words), promise);
  await page.screenshot({ path: join(root, 'public/pictures', language, 'preview.png') });
  await context.close();
};

const printCousinChart = async (browser: Browser, language: Language): Promise<void> => {
  const page = await browser.newPage({ locale: languages[language].locale });
  await page.goto(`${site}cousin-chart/`);
  await page.locator(`html[lang=${language}]`).waitFor();
  const file = join(root, 'public/templates', printedCharts[language]);
  const margin = { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' };
  await page.pdf({ path: `${file}.pdf`, format: 'A4', landscape: true, margin });
  if (language === 'en') {
    await page.pdf({ path: `${file}-letter.pdf`, format: 'Letter', landscape: true, margin });
  }
  await page.close();
};

const browser = await chromium.launch();
await Promise.all(
  (Object.keys(languages) as Language[]).flatMap((language) => [
    takeViews(browser, language),
    takePreview(browser, language),
    printCousinChart(browser, language),
  ]),
);
await browser.close();
