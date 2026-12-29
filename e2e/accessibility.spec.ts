import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { Page, expect, test } from '@playwright/test';
import type { AxeResults } from 'axe-core';
import { choose, openExample, withoutFilePickers } from './journeys';

const axeSource = readFileSync(
  createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  'utf8',
);

const readingPages = [
  '',
  'how-to-start-a-family-tree/',
  'gedcom-viewer/',
  'move-your-tree/',
  'family-tree-template/',
  'print-family-tree/',
  'cousin-chart/',
  'nordic-surnames/',
  'free-archives/',
  'myheritage-alternative/',
];

const views = [
  'ancestors',
  'hourglass',
  'descendants',
  'fan',
  'timeline',
  'places',
  'people',
  'next',
  'book',
  'sources',
  'numbers',
  'person',
];

const findProblems = async (page: Page): Promise<readonly string[]> => {
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map(({ finished }) => finished.catch(() => undefined))),
  );
  await page.evaluate(axeSource);
  const { violations } = await page.evaluate<AxeResults>(
    `axe.run(document, { resultTypes: ['violations'] })`,
  );
  return violations.flatMap(({ help, nodes }) =>
    nodes.map(({ target }) => `${help}: ${target.join(' ')}`),
  );
};

test.skip(({ browserName }) => browserName !== 'chromium', 'The rules are the same everywhere');
// Colours are only judged where they are in view, so the window is as tall as the longest list.
test.use({
  bypassCSP: true,
  contextOptions: { reducedMotion: 'reduce' },
  viewport: { width: 1280, height: 4000 },
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`in the ${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test('everyone can use the pages to read', async ({ page }) => {
      for (const path of readingPages) {
        await page.goto(`/${path}`);
        expect.soft(await findProblems(page), path).toEqual([]);
      }
    });

    test('everyone can use the settings, in every language', async ({ page }) => {
      await page.goto('/');
      for (const [button, language] of [
        ['Settings', 'Dansk'],
        ['Indstillinger', 'English'],
      ]) {
        await page.getByRole('button', { name: button }).click();
        await expect(page.getByRole('dialog', { name: button })).toBeVisible();
        expect.soft(await findProblems(page), button).toEqual([]);
        await page.getByText(language).click();
      }
    });

    test('everyone can use the views of a tree', async ({ page }) => {
      await withoutFilePickers(page);
      await openExample(page);
      const tree = page.url().replace(/[^/]+\/[^/]+$/, '');
      for (const view of views) {
        await page.goto(`${tree}${view}/start`);
        await expect(page.locator('main, app-person-profile').first()).toBeVisible();
        expect.soft(await findProblems(page), view).toEqual([]);
      }
      await choose(page, 'Add a recording or a document', {
        name: 'Clara.wav',
        mimeType: 'audio/wav',
        buffer: Buffer.from('RIFF'),
      });
      await expect(page.locator('audio')).toBeVisible();
      expect.soft(await findProblems(page), 'a person with a recording').toEqual([]);
    });
  });
}

test('bars and dots are still there in high contrast', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openExample(page);
  const colourOf = (selector: string, part?: string): Promise<string> =>
    page
      .locator(selector)
      .first()
      .evaluate((element, name) => getComputedStyle(element, name).backgroundColor, part);

  await page.getByRole('link', { name: 'Timeline' }).click();
  expect(await colourOf('[app-lifeline-row] .bar')).not.toBe(await colourOf('body'));
  await page.getByRole('link', { name: 'Places' }).click();
  expect(await colourOf('[data-line="ff"]', '::before')).not.toBe(await colourOf('body'));
});
