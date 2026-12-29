import { type Browser, chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { templates } from '../src/app/family-tree-template/constants.ts';
import {
  type Paper,
  type Words,
  drawAncestorChart,
  drawFamilySheet,
  drawFanChart,
} from './templates/drawings.ts';
import { toWebp } from './webp.ts';

const root = join(import.meta.dirname, '..');
const font = readFileSync(
  join(
    root,
    'node_modules/@fontsource-variable/familjen-grotesk/files/familjen-grotesk-latin-wght-normal.woff2',
  ),
  'base64',
);
const styles = `
  @font-face { font-family: Grotesk; font-weight: 400 700; src: url(data:font/woff2;base64,${font}); }
  @page { margin: 0; }
  body { margin: 0; }
  svg { display: block; font-family: Grotesk; }
  .title { font-size: 7.4px; font-weight: 680; letter-spacing: -0.02em; fill: #15201d; }
  .heading { font-size: 4.2px; font-weight: 650; fill: #15201d; }
  .label { font-size: 2.5px; fill: #576661; }
  .number { font-size: 3px; font-weight: 650; fill: #576661; }
  .rule { stroke: #b4c0bc; stroke-width: 0.2; }
  .connector { fill: none; stroke: #9aa8a3; stroke-width: 0.35; stroke-linejoin: round; }
  .sector { fill-opacity: 0.13; stroke: #9aa8a3; stroke-width: 0.25; stroke-linejoin: round; }
  .middle { fill: none; stroke: #15201d; stroke-width: 0.5; }
`;
const papers = {
  a4: { width: 210, height: 297 },
  letter: { width: 215.9, height: 279.4 },
};
const languages = { en: ['a4', 'letter'], da: ['a4'] } as const;

type Language = keyof typeof languages;

const sideways = ({ width, height }: Paper): Paper => ({ width: height, height: width });

const drawings: Readonly<
  Record<(typeof templates)[number]['name'], (paper: Paper, words: Words) => string>
> = {
  ancestors4: (paper, words) => drawAncestorChart(paper, words, 4),
  ancestors5: (paper, words) => drawAncestorChart(paper, words, 5),
  fan: drawFanChart,
  family: drawFamilySheet,
};

const makeTemplates = async (browser: Browser, language: Language): Promise<void> => {
  const words: Words = JSON.parse(
    readFileSync(join(import.meta.dirname, 'templates', `${language}.json`), 'utf8'),
  );
  const page = await browser.newPage({ deviceScaleFactor: 0.8 });
  for (const { name, files, isUpright } of templates) {
    for (const paper of languages[language]) {
      const file = files[language];
      const { width, height } = isUpright ? papers[paper] : sideways(papers[paper]);
      await page.setContent(
        `<!doctype html><html lang="${language}"><title>${words.titles[name]}</title><style>${styles}</style>${drawings[name]({ width, height }, words)}</html>`,
      );
      await page.evaluate(() => document.fonts.ready);
      await page.pdf({
        path: join(root, 'public/templates', `${file}${paper === 'letter' ? '-letter' : ''}.pdf`),
        width: `${width}mm`,
        height: `${height}mm`,
        printBackground: true,
      });
      if (paper === 'a4') {
        const picture = await page.locator('svg').screenshot();
        writeFileSync(
          join(root, 'public/pictures', language, `template-${name}.webp`),
          await toWebp(page, picture),
        );
      }
    }
  }
  await page.close();
};

mkdirSync(join(root, 'public/templates'), { recursive: true });
const browser = await chromium.launch();
await Promise.all(
  (Object.keys(languages) as Language[]).map((name) => makeTemplates(browser, name)),
);
await browser.close();
