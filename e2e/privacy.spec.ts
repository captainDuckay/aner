import { Page, expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

const savingTakesAtMostMs = 30_000;

const listSiteFiles = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const manifest = await (await fetch('ngsw.json')).json();
    return Object.keys(manifest.hashTable);
  });

const countUnsaved = (page: Page, files: readonly string[]): Promise<number> =>
  page.evaluate(async (paths) => {
    const saved = await Promise.all(paths.map((path) => caches.match(path)));
    return saved.filter((response) => !response).length;
  }, files);

test.setTimeout(savingTakesAtMostMs * 2);

test('nothing leaves the site, and it works without a connection', async ({ page, context }) => {
  const requests: URL[] = [];
  context.on('request', (request) => requests.push(new URL(request.url())));

  await openExample(page);
  const files = await listSiteFiles(page);
  await expect.poll(() => countUnsaved(page, files), { timeout: savingTakesAtMostMs }).toBe(0);

  await context.setOffline(true);
  await page.reload();
  await expect(card(page, 'Clara Linden')).toBeVisible();
  await page.getByRole('link', { name: 'People' }).click();
  await expect(page.getByRole('cell', { name: 'Aksel Linden' })).toBeVisible();
  await page.goto('/#/start');
  await expect(page.getByRole('heading', { name: 'Start with yourself' })).toBeVisible();

  const { origin } = new URL(page.url());
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.filter((url) => url.origin !== origin && url.protocol !== 'blob:')).toEqual([]);
});
