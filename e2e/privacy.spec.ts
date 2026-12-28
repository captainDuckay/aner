import { expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

test('nothing leaves the site, and it works without a connection', async ({ page, context }) => {
  const requests: URL[] = [];
  context.on('request', (request) => requests.push(new URL(request.url())));

  await openExample(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(card(page, 'Clara Linden')).toBeVisible();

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
