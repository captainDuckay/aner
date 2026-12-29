import { expect, test } from '@playwright/test';
import { openExample } from './journeys';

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
