import { Page, expect, test } from '@playwright/test';
import {
  card,
  choose,
  nameOf,
  openExample,
  openFile,
  smallFile,
  withoutFilePickers,
} from './journeys';

const picture = {
  name: 'Clara på stranden.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
};

const silence = Buffer.alloc(44 + 8000);
silence.write('RIFF', 0);
silence.writeUInt32LE(silence.length - 8, 4);
silence.write('WAVEfmt ', 8);
silence.writeUInt32LE(16, 16);
silence.writeUInt16LE(1, 20);
silence.writeUInt16LE(1, 22);
silence.writeUInt32LE(8000, 24);
silence.writeUInt32LE(8000, 28);
silence.writeUInt16LE(1, 32);
silence.writeUInt16LE(8, 34);
silence.write('data', 36);
silence.writeUInt32LE(8000, 40);
silence.fill(128, 44);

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
  expect(nameOf(saved)).toBe('Example the Linden family.zip');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', await saved.path());
  await expect(page).toHaveURL(/\/tree\//);
  await isShown(page, 'Clara Linden');
});

test('a copy as GEDCOM 7 carries the photos, and opens again', async ({ page }) => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await choose(page, 'Add photos', picture);
  await expect(
    page.getByRole('list').getByRole('button', { name: 'Photo of Clara Linden' }),
  ).toBeVisible();

  const menu = page.locator('#tree-menu');
  const version7 = menu.getByRole('button', { name: 'Download a copy as GEDCOM 7' });
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: /49 people$/ }).click();
  await version7.click();
  const saved = await started;
  expect(nameOf(saved)).toBe('Example the Linden family (GEDCOM 7).gdz');
  await expect(page.getByText('The tree here is unchanged.')).toBeVisible();

  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', await saved.path());
  await expect(page).toHaveURL(/\/tree\//);
  await isShown(page, 'Clara Linden');
  await page.getByRole('button', { name: /49 people$/ }).click();
  await expect(menu.getByRole('button', { name: 'Download the whole tree' })).toBeVisible();
  await expect(version7).toBeHidden();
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

test('a photo from another tree does not replace one with the same file name', async ({ page }) => {
  const drawing = (colour: string) => ({
    name: 'nora.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><path fill="${colour}" d="M0 0h9v9H0z"/></svg>`,
    ),
  });
  for (const [title, colour] of [
    ['mothers tree', 'red'],
    ['my tree', 'blue'],
  ]) {
    await page.goto('/#/');
    await openFile(page, { name: `${title}.ged`, text: smallFile.text });
    await page.getByRole('button', { name: /Nora Berg/ }).click();
    await card(page, 'Nora Berg').click();
    await page.getByRole('link', { name: 'Life story' }).click();
    await choose(page, 'Add photos', drawing(colour));
    await expect(page.getByRole('list').getByRole('button', { name: /^Photo of/ })).toHaveCount(1);
  }

  await page.getByRole('button', { name: /2 people$/ }).click();
  await page.getByRole('link', { name: 'Compare with another tree' }).click();
  await page.getByRole('button', { name: /Mothers tree/ }).click();
  const entry = page.locator('li[app-person-differences]');
  await expect(entry).toContainText('Photo');
  await entry.getByRole('button', { name: /^Add/ }).click();
  await expect(page.getByText('There is nothing in this file that your tree')).toBeVisible();
  await page.goBack();
  const photos = page.locator('[app-person-photos] li img[src]');
  await expect(photos).toHaveCount(2);
  const colours = await photos.evaluateAll((images) =>
    Promise.all(
      images.map(async (image) => {
        const picture = image as HTMLImageElement;
        await picture.decode();
        const canvas = new OffscreenCanvas(1, 1).getContext('2d');
        canvas?.drawImage(picture, 0, 0, 1, 1);
        return canvas?.getImageData(0, 0, 1, 1).data.join();
      }),
    ),
  );
  expect(new Set(colours).size).toBe(2);
});

test('a recording and a document are kept with a person and saved with the tree', async ({
  page,
}) => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  const profile = page.locator('app-person-profile');
  await choose(page, 'Add a recording or a document', {
    name: 'Clara fortæller.wav',
    mimeType: 'audio/wav',
    buffer: silence,
  });
  const name = profile.getByRole('textbox', { name: 'Name' });
  await expect(name).toHaveValue('Clara fortæller');
  await name.fill('Clara about her childhood, 1987');
  await name.press('Enter');
  await choose(page, 'Add a recording or a document', {
    name: 'Baptism.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4'),
  });
  await expect(profile.getByRole('link', { name: 'Save a copy of Baptism' })).toHaveAttribute(
    'download',
    'Baptism.pdf',
  );

  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save file' }).click();
  const saved = await (await started).path();
  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', saved);
  await expect(page).toHaveURL(/\/tree\//);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();

  const recording = profile.getByLabel('Clara about her childhood, 1987', { exact: true });
  await expect
    .poll(() => recording.evaluate((audio: HTMLAudioElement) => audio.duration))
    .toBeCloseTo(1);
  await profile.getByRole('button', { name: 'Remove Baptism' }).click();
  await expect(profile.getByRole('textbox', { name: 'Name' })).toHaveCount(1);
});
