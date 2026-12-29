import { expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

test.use({ serviceWorkers: 'block' });

test('says so when a page cannot be fetched, and gets it on the next try', async ({ page }) => {
  await openExample(page);
  await page.route('**/chunk-*', (route) => route.abort());
  await page.getByRole('link', { name: 'Timeline' }).first().click();
  await expect(page.getByText('Part of the site did not load.')).toBeVisible();

  await page.unroute('**/chunk-*');
  await page.getByRole('button', { name: 'Load again' }).click();
  await page.getByRole('link', { name: 'Timeline' }).first().click();
  await expect(page).toHaveURL(/timeline/);
});

test('says so when a form cannot be fetched, instead of doing nothing', async ({ page }) => {
  await page.goto('/');
  await page.route('**/chunk-*', async (route) => {
    const response = await route.fetch();
    if ((await response.text()).includes('app-title-form')) await route.abort();
    else await route.fulfill({ response });
  });
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Part of the site did not load.');

  await page.unroute('**/chunk-*');
  await dialog.getByRole('button', { name: 'Load again' }).click();
  await card(page, 'Clara Linden').click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeVisible();
});
