import { Page, expect, test } from '@playwright/test';
import { card, openExample, openFile, smallFile, withoutFilePickers } from './journeys';

const picture = {
  name: 'Clara på stranden.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
};

const choose = async (page: Page, button: string, files: Parameters<Page['setInputFiles']>[1]) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button }).first().click();
  await (await chooser).setFiles(files);
};

const isShown = (page: Page, name: string) =>
  expect
    .poll(() =>
      card(page, name)
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);

test.beforeEach(async ({ page }) => {
  await withoutFilePickers(page);
});

test('a photo can be added, described, and carried along in one file', async ({ page }) => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await choose(page, 'Add photos', picture);

  await page.getByRole('list').getByRole('button', { name: 'Photo of Clara Linden' }).click();
  const viewer = page.getByRole('dialog', { name: 'Photo' });
  const caption = viewer.getByRole('textbox', { name: 'Caption' });
  await caption.fill('Clara at the beach');
  await caption.press('Enter');
  await expect(viewer.getByRole('img', { name: 'Clara at the beach' })).toBeVisible();
  await expect(viewer.getByText('Main photo')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();

  await page.getByRole('link', { name: 'Tree', exact: true }).click();
  await isShown(page, 'Clara Linden');

  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save file' }).click();
  const saved = await started;
  expect(saved.suggestedFilename()).toBe('Example the Linden family.zip');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', await saved.path());
  await expect(page).toHaveURL(/\/tree\//);
  await isShown(page, 'Clara Linden');
});

test('photos in a folder are found and matched', async ({ page }) => {
  await page.goto('/');
  await openFile(page, {
    name: smallFile.name,
    text: smallFile.text.replace(
      '1 _COLOUR green',
      '1 OBJE\n2 FILE C:\\Users\\Nora\\Pictures\\nora.png\n2 FORM png',
    ),
  });
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  await expect(card(page, 'Nora Berg')).toBeVisible();
  await expect(card(page, 'Nora Berg').locator('img')).toHaveCount(0);

  const folder = test.info().outputPath('Pictures');
  await import('node:fs/promises').then(async ({ mkdir, writeFile }) => {
    await mkdir(folder, { recursive: true });
    await writeFile(`${folder}/NORA.png`, picture.buffer);
  });
  await page.getByRole('button', { name: '2 people' }).click();
  await choose(page, 'Find 1 missing photo', folder);
  await expect(page.getByText('Found 1 of 1 photo')).toBeVisible();
  await isShown(page, 'Nora Berg');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
});
