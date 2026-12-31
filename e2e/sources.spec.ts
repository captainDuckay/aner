import { expect, test } from '@playwright/test';
import { card, choose, openExample, openFile, smallFile, withoutFilePickers } from './journeys';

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

test('a page on the web is kept with the tree, for everyone it tells about', async ({ page }) => {
  await withoutFilePickers(page);
  await page.goto('/');
  const reference = '\n2 SOUR Census\n3 PAGE Household 14, https://archive.example/census/14';
  await openFile(page, {
    name: smallFile.name,
    text: smallFile.text
      .replace('2 DATE 4 JUN 1988', (date) => date + reference)
      .replace('2 DATE ABT 1902', (date) => date + reference),
  });
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  await page.getByRole('button', { name: /2 people$/ }).click();
  await page.getByRole('link', { name: 'Sources' }).click();
  await page.getByText('1 reference leads to a page on the web').click();
  await expect(page.getByText('Nora Berg and 1 other')).toBeVisible();
  await choose(page, 'Keep a copy', {
    name: 'Census 14.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4'),
  });
  await expect(page.getByText('Kept a copy from Census, for 2 facts')).toBeVisible();
  await expect(page.getByText(/to a page on the web/)).toHaveCount(0);

  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save file' }).click();
  const saved = await (await started).path();
  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', saved);
  await card(page, 'Emil Berg').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  const note = page.locator('details', { hasText: 'Census' });
  await note.locator('summary').click();
  await expect(note.getByText(/^Added /)).toBeVisible();
  await expect(note.getByRole('link', { name: 'Save a copy of Census 14' })).toHaveAttribute(
    'href',
    /^blob:/,
  );
  await note.getByRole('button', { name: 'Remove Census 14' }).click();
  await expect(note.getByText('This page can disappear from the web')).toBeVisible();
});

test('a picture dropped on a source is a copy of it, and not a photo of the person', async ({
  page,
}) => {
  await openExample(page);
  await page.goto(page.url().replace(/#.*/, (hash) => hash.replace(/hourglass.*/, 'person/start')));
  const note = page.locator('details', { hasText: 'Civil registration' }).first();
  await note.locator('summary').click();
  await note.evaluate(async (target) => {
    const canvas = new OffscreenCanvas(40, 40);
    canvas.getContext('2d')?.fillRect(0, 0, 40, 40);
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([await canvas.convertToBlob()], 'Certificate.png', { type: 'image/png' }),
    );
    for (const type of ['dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }));
    }
  });
  await note.getByRole('button', { name: 'Look at Certificate' }).click();
  const viewer = page.getByRole('dialog', { name: 'Photo' });
  await expect(viewer.getByRole('img', { name: 'Certificate' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(page.locator('[app-person-photos] li')).toHaveCount(0);
});
