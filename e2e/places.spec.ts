import { expect, test } from '@playwright/test';
import { openExample } from './journeys';

test('the map shows where the family lived, and one person’s way between places', async ({
  page,
}) => {
  await openExample(page);
  await page.getByRole('link', { name: 'Places' }).click();
  const map = page.getByRole('group', { name: /^Map/ });
  await expect(map.getByRole('button', { name: 'Kinsale, 7 people' })).toBeVisible();

  await map.getByRole('button', { name: 'Ribe, 10 people' }).click();
  const list = page.getByRole('region', { name: 'Places' });
  await expect(list.getByRole('heading', { name: 'Ribe' })).toBeVisible();
  await list.getByRole('link', { name: 'Jens Thorup' }).first().click();
  await expect(
    page.getByRole('complementary').getByRole('heading', { name: 'Jens Thorup' }),
  ).toBeVisible();

  await list.getByRole('button', { name: 'All places' }).click();
  await expect(list.getByRole('button', { name: /North Sea/ })).toBeVisible();
  await expect(map.getByRole('button', { name: /North Sea/ })).toHaveCount(0);
});

test('the map works without a connection once it has been used', async ({ page, context }) => {
  await openExample(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.getByRole('link', { name: 'Places' }).click();
  const kinsale = page.getByRole('button', { name: 'Kinsale, 7 people' });
  await expect(kinsale).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(kinsale).toBeVisible();
});
