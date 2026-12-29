import { expect, test } from '@playwright/test';
import { openExample } from './journeys';

test('a source is corrected in one place, and merged with another by giving it the same name', async ({
  page,
}) => {
  await openExample(page);
  await page.getByRole('button', { name: /Linden family/ }).click();
  await page.getByRole('link', { name: 'Sources' }).click();
  const register = page.getByRole('listitem').filter({ hasText: 'Parish register' });
  await register.getByText('Parish register').click();
  await expect(register.getByRole('link', { name: /Peder Christensen/ })).toBeVisible();

  await page.getByRole('button', { name: 'Edit Parish register' }).click();
  await page.getByLabel('Name').fill('Church book');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Church book', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Edit Family Bible' }).click();
  await page.getByLabel('Name').fill('Church book');
  await expect(page.getByText(/they become one/)).toBeVisible();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Church book', { exact: true })).toHaveCount(1);
  await expect(page.getByText('Family Bible')).toHaveCount(0);

  await page.getByText('Undo', { exact: true }).click();
  await expect(page.getByText('Family Bible')).toBeVisible();
});

test('a source on a person’s page leads to everything it tells', async ({ page }) => {
  await openExample(page);
  await page.goto(page.url().replace(/#.*/, (hash) => hash.replace(/hourglass.*/, 'person/start')));
  const note = page.locator('details', { hasText: 'Civil registration' }).first();
  await note.locator('summary').click();
  await note.getByRole('link', { name: 'Everything from this source' }).click();
  await expect(page.getByRole('heading', { name: 'Sources' })).toBeVisible();
  await expect(page.locator('details[open]')).toContainText('Civil registration');
});
