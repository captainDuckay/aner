import { readFile } from 'node:fs/promises';
import { Download, Page, expect, test } from '@playwright/test';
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
  name: 'Clara.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
};

const treeMenu = (page: Page) => page.getByRole('button', { name: /people?$|person$/ });

const downloadBackup = async (page: Page): Promise<Download> => {
  const started = page.waitForEvent('download');
  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('button', { name: 'Download a backup' }).click();
  return started;
};

const rename = async (page: Page, title: string): Promise<void> => {
  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('button', { name: 'Rename' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill(title);
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(treeMenu(page)).toContainText(title);
};

const renamePerson = async (page: Page, from: string, to: string): Promise<void> => {
  await card(page, from).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('dialog').getByLabel('First names').fill(to);
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
};

const removeTree = async (page: Page, title: string): Promise<void> => {
  await page.getByRole('button', { name: `Remove ${title}` }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('link', { name: title })).toBeHidden();
};

test.beforeEach(async ({ page }) => {
  await withoutFilePickers(page);
});

test('a tree comes back whole from a backup, and never replaces a newer one', async ({ page }) => {
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await choose(page, 'Add photos', picture);
  await page.getByRole('link', { name: 'Tree', exact: true }).click();
  await rename(page, 'Linden: my side?');
  const address = /tree\/\w+/.exec(page.url())?.[0] ?? '';

  const backup = await downloadBackup(page);
  expect(nameOf(backup)).toMatch(/^\d{4}-\d\d-\d\d Linden my side\.aner$/);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  const file = await backup.path();
  const named = { name: 'kept.aner', mimeType: '', buffer: await readFile(file) };

  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', named);
  await expect(page).toHaveURL(new RegExp(address));

  await renamePerson(page, 'Clara Linden', 'Clara Sofie');
  await expect(card(page, 'Clara Sofie Linden')).toBeVisible();
  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', named);
  await expect(treeMenu(page)).toContainText('Linden: my side? (backup from');
  await expect(card(page, 'Clara Linden')).toBeVisible();

  await page.goto('/#/');
  await expect(page.locator('li[app-stored-tree]')).toHaveCount(2);
  await removeTree(page, 'Linden: my side? (backup');
  await removeTree(page, 'Linden: my side?');
  await choose(page, 'Open a GEDCOM file', named);
  await expect(page).toHaveURL(new RegExp(address));
  await expect(treeMenu(page)).toContainText('Linden: my side?49 people');
  await expect
    .poll(() =>
      card(page, 'Clara Linden')
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
});

test('knows what is saved when the backup is from a device whose clock is ahead', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2040-01-01'));
  await openExample(page);
  await card(page, 'Clara Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await choose(page, 'Add photos', picture);
  await page.getByRole('link', { name: 'Tree', exact: true }).click();
  const backup = await downloadBackup(page);
  const file = { name: 'ahead.aner', mimeType: '', buffer: await readFile(await backup.path()) };
  await page.goto('/#/');
  await removeTree(page, 'Example: the Linden family');

  await page.clock.setFixedTime(new Date('2027-01-01'));
  await choose(page, 'Open a GEDCOM file', file);
  const saved = page.getByText('Saved', { exact: true });
  await expect(saved).toBeVisible();
  await renamePerson(page, 'Clara Linden', 'Clara Sofie');
  await expect(page.getByText('Only in this browser')).toBeVisible();
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(saved).toBeVisible();
});

test('all trees go into one backup, and come back together', async ({ page }) => {
  await openExample(page);
  await page.goto('/#/');
  await openFile(page, smallFile);
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  await renamePerson(page, 'Nora Berg', 'Nora Maria');
  await expect(card(page, 'Nora Maria Berg')).toBeVisible();

  await page.goto('/#/');
  await expect(page.getByText('Changes only in this browser')).toBeVisible();
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download a backup of all trees' }).click();
  const backup = await started;
  expect(nameOf(backup)).toMatch(/^\d{4}-\d\d-\d\d Your trees\.aner$/);
  await expect(page.getByText('Changes only in this browser')).toBeHidden();
  const file = { name: 'all.aner', mimeType: '', buffer: await readFile(await backup.path()) };

  await removeTree(page, 'Berg family');
  await removeTree(page, 'Example: the Linden family');
  await choose(page, 'Open a GEDCOM file', file);
  await expect(page.getByText('2 trees are back.')).toBeVisible();
  await expect(page.locator('li[app-stored-tree]')).toHaveCount(2);
  await page.getByRole('link', { name: 'Berg family' }).click();
  await expect(card(page, 'Nora Maria Berg')).toBeVisible();
});

test('a file from the first version of the format opens, and half of one is refused', async ({
  page,
}) => {
  const buffer = await readFile('src/app/backup/released/version-1.aner');
  await page.goto('/');
  const half = buffer.subarray(0, buffer.length / 2);
  await choose(page, 'Open a GEDCOM file', { name: 'half.aner', mimeType: '', buffer: half });
  await expect(page.getByRole('alert')).toContainText('half.aner is damaged');

  await choose(page, 'Open a GEDCOM file', { name: 'old.aner', mimeType: '', buffer });
  await expect(page.getByText('2 trees are back.')).toBeVisible();
  await page.getByRole('link', { name: 'Familien Berg: mors side?' }).click();
  await expect(card(page, 'Åse Berg')).toBeVisible();
});

test('work goes on in the backup itself, in a browser that can save into it', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a site save into the file it opened');
  await page.addInitScript(() => {
    const findFile = async () =>
      (await navigator.storage.getDirectory()).getFileHandle('berg.aner', { create: true });
    Reflect.set(window, 'showSaveFilePicker', async () => {
      document.title = 'Asked where to save';
      return findFile();
    });
    Reflect.set(window, 'showOpenFilePicker', async () => [await findFile()]);
  });
  await openExample(page);
  await treeMenu(page).click();
  await page.locator('#tree-menu').getByRole('button', { name: 'Save as a file' }).click();
  await expect(page.getByText('Saved to berg.aner')).toBeVisible();
  await renamePerson(page, 'Clara Linden', 'Clara Sofie');
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.goto('/#/');
  await removeTree(page, 'Example: the Linden family');
  await page.getByRole('button', { name: 'Open a GEDCOM file' }).click();
  await expect(card(page, 'Clara Sofie Linden')).toBeVisible();
  await renamePerson(page, 'Clara Sofie Linden', 'Clara');
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page.getByText('Saved to berg.aner')).toBeVisible();

  const copyFile = (from: string, to: string) =>
    page.evaluate(
      async ([source, target]) => {
        const folder = await navigator.storage.getDirectory();
        const stream = await (
          await folder.getFileHandle(target, { create: true })
        ).createWritable();
        await stream.write(await (await folder.getFileHandle(source)).getFile());
        await stream.close();
      },
      [from, to] as const,
    );
  await copyFile('berg.aner', 'older.aner');
  await renamePerson(page, 'Clara Linden', 'Clara Marie');
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.evaluate(() =>
    Reflect.set(window, 'showOpenFilePicker', async () => [
      await (await navigator.storage.getDirectory()).getFileHandle('older.aner'),
    ]),
  );
  await page.evaluate(() => (location.hash = '#/'));
  await page.getByRole('button', { name: 'Open a GEDCOM file' }).click();
  await expect(treeMenu(page)).toContainText('(backup from');
  await renamePerson(page, 'Clara Linden', 'Clara Emilie');
  await page.evaluate(() => (document.title = 'Not asked'));
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page).toHaveTitle('Asked where to save');
});
