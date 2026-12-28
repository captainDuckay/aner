import { Page, expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

const savingTakesAtMostMs = 30_000;

const isSavedForOffline = (page: Page): Promise<boolean> =>
  page.evaluate(() => navigator.serviceWorker.controller !== null);

test.setTimeout(savingTakesAtMostMs * 2);

test('nothing leaves the site, and it works without a connection', async ({ page, context }) => {
  const requests: URL[] = [];
  context.on('request', (request) => requests.push(new URL(request.url())));

  await openExample(page);
  await expect.poll(() => isSavedForOffline(page), { timeout: savingTakesAtMostMs }).toBe(true);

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
