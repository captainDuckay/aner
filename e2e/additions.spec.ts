import { expect, test } from '@playwright/test';
import { card, download, openExample, withoutFilePickers } from './journeys';

test('what is added shows up with its date, and leaves again with an undo', async ({ page }) => {
  await withoutFilePickers(page);
  await openExample(page);
  const openAdditions = async () => {
    await page.getByRole('button', { name: /people$/ }).click();
    await page.getByRole('link', { name: 'Latest additions' }).click();
  };
  await openAdditions();
  await expect(page.getByText('Nothing yet.')).toBeVisible();
  await page.goBack();

  await card(page, 'Aksel Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await page.getByRole('article').getByRole('button', { name: 'Child', exact: true }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('First names').fill('Ida Marie');
  await form.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Write a note' }).first().click();
  await form.getByRole('textbox').fill('He sailed to Hull');
  await form.getByRole('button', { name: 'Save' }).click();

  await openAdditions();
  const [ida, aksel] = ['Ida Marie', 'Aksel Linden'].map((name) =>
    page.getByRole('listitem').filter({ hasText: name }),
  );
  await expect(ida).toContainText('New in the tree');
  await expect(aksel).toContainText('Added: 1 note');
  await page.getByRole('button', { name: 'Undo' }).first().click();
  await expect(aksel).toHaveCount(0);
  await expect(ida).toBeVisible();
  await page.getByRole('button', { name: 'Redo' }).first().click();
  await expect(aksel).toContainText('Added: 1 note');
  await page.reload();
  await expect(aksel).toContainText('Added: 1 note');
  expect(await download(page, 'Download the whole tree')).toMatch(
    /1 NOTE He sailed to Hull\n2 _ANERADDED \d+ [A-Z]{3} \d{4}/,
  );

  await aksel.getByRole('link', { name: 'Aksel Linden' }).click();
  await expect(page.getByRole('heading', { name: 'Aksel Linden', level: 1 })).toBeVisible();
});
