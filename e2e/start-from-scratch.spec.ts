import { expect, test } from '@playwright/test';
import { card, withoutFilePickers } from './journeys';

test('a tree grows from one person and is still there after a reload', async ({ page }) => {
  await withoutFilePickers(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Start from scratch' }).click();
  await page.getByLabel('Your first names').fill('Nora');
  await page.getByLabel('Your surname at birth').fill('Berg');
  await page.getByLabel('When were you born?').fill('4/6 1988');
  await page.getByLabel('Your mother’s full name').fill('Ellen Dam');
  await page.getByRole('button', { name: 'Show my tree' }).click();

  await expect(card(page, 'Ellen Dam')).toBeVisible();
  await page.getByRole('button', { name: 'Add father' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('First names').fill('Emil');
  await dialog.getByLabel('Surname at birth').fill('Berg');
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(card(page, 'Emil Berg')).toBeVisible();

  await page.reload();
  await expect(card(page, 'Emil Berg')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your tree', exact: true })).toBeVisible();
  await expect(page.getByText('3 people')).toBeVisible();
  await expect(page.getByText('Changes only in this browser')).toBeVisible();
});
