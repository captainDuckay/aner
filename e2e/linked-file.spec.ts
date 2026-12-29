import { Page, expect, test } from '@playwright/test';
import { card, smallFile } from './journeys';

const fileName = 'berg.ged';

test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'Only Chromium lets a site save into the file it opened',
);

const writeFile = (page: Page, text: string): Promise<void> =>
  page.evaluate(
    async ([name, content]) => {
      const folder = await navigator.storage.getDirectory();
      const file = await folder.getFileHandle(name, { create: true });
      const stream = await file.createWritable();
      await stream.write(content);
      await stream.close();
    },
    [fileName, text] as const,
  );

const readFile = (page: Page): Promise<string> =>
  page.evaluate(async (name) => {
    const folder = await navigator.storage.getDirectory();
    return (await (await folder.getFileHandle(name)).getFile()).text();
  }, fileName);

const returnToPage = (page: Page): Promise<unknown> =>
  page.evaluate(() => window.dispatchEvent(new Event('focus')));

const rename = async (page: Page, from: string, to: string): Promise<void> => {
  await card(page, from).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('dialog').getByLabel('First names').fill(to);
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript((name) => {
    const pickFile = async () => {
      const folder = await navigator.storage.getDirectory();
      return [await folder.getFileHandle(name)];
    };
    Reflect.set(window, 'showOpenFilePicker', pickFile);
    const setConsumer = (consume: (launch: object) => void) =>
      window.addEventListener('launch', async () => consume({ files: await pickFile() }));
    Object.defineProperty(window, 'launchQueue', { value: { setConsumer } });
  }, fileName);
  await page.goto('/');
  await writeFile(page, smallFile.text);
  await page.getByRole('button', { name: 'Open a GEDCOM file' }).click();
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  await expect(card(page, 'Emil Berg')).toBeVisible();
});

test('saves into the file it was opened from', async ({ page }) => {
  await rename(page, 'Emil Berg', 'Emil Johan');
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page.getByText(`Saved to ${fileName}`)).toBeVisible();
  expect(await readFile(page)).toContain('Emil Johan /Berg/');
});

test('follows changes another program made, and asks when both changed', async ({ page }) => {
  await writeFile(page, smallFile.text.replace('Emil', 'Edvard'));
  await returnToPage(page);
  await expect(card(page, 'Edvard Berg')).toBeVisible();

  await rename(page, 'Edvard Berg', 'Edvard Johan');
  await writeFile(page, smallFile.text.replace('Emil', 'Elias'));
  await returnToPage(page);
  await page.getByRole('button', { name: 'See what differs' }).click();
  await expect(page.locator('li[app-person-differences]')).toContainText('Elias Berg');
  await page.getByRole('button', { name: 'The one here' }).click();
  await expect(page.getByText(`Saved to ${fileName}`)).toBeVisible();
  expect(await readFile(page)).toContain('Edvard Johan /Berg/');
});

test('opening the same file again returns to the same tree', async ({ page }) => {
  await rename(page, 'Emil Berg', 'Emil Johan');
  await expect(card(page, 'Emil Johan Berg')).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: 'Open a GEDCOM file' }).click();
  await expect(card(page, 'Emil Johan Berg')).toBeVisible();
});

test('returns to the tree when its file is opened from the computer', async ({ page }) => {
  const address = page.url();
  await page.goto('/#/example');
  await expect(card(page, 'Clara Linden')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('launch')));
  await expect(card(page, 'Emil Berg')).toBeVisible();
  expect(/tree\/[^/]+/.exec(page.url())).toEqual(/tree\/[^/]+/.exec(address));
});
