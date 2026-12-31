import { expect, test } from '@playwright/test';
import { card, download, openExample, openFile, smallFile, withoutFilePickers } from './journeys';

test.beforeEach(async ({ page }) => {
  await withoutFilePickers(page);
  await page.goto('/');
});

test('opens a file, asks who it is about, and gives everything back', async ({ page }) => {
  await openFile(page, smallFile);
  await expect(page.getByRole('heading', { name: 'Who is this tree about?' })).toBeVisible();
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  await expect(card(page, 'Emil Berg')).toBeVisible();

  const text = await download(page, 'Download the whole tree');
  expect(text).toContain('1 _COLOUR green');
  expect(text).toContain('2 DATE ABT 1902');
});

test('explains what is wrong with a file it cannot read', async ({ page }) => {
  await openFile(page, { name: 'holiday.ged', text: 'Dear diary' });
  await expect(page.getByRole('alert')).toContainText('holiday.ged is not a GEDCOM file');
});

test('an event with a source can be changed, undone and redone', async ({ page }) => {
  await openFile(page, smallFile);
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  await card(page, 'Emil Berg').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await page.getByRole('button', { name: 'Edit birth' }).click();

  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Edit birth' }).click();
  await dialog.getByLabel('When').fill('2. marts 1902');
  await dialog.getByLabel('Where').fill('Odense, Denmark');
  await dialog.getByRole('button', { name: 'Add a source' }).click();
  await dialog.getByLabel('Source', { exact: true }).fill('Parish register');
  await dialog.getByLabel('Page, entry or link').fill('Page 14');
  await dialog.getByRole('button', { name: 'Save' }).click();

  const story = page.locator('.story');
  await expect(story).toContainText('2 Mar 1902 in Odense');
  await expect(page.getByText('Parish register')).toBeVisible();
  await expect(page.getByText('Only in this browser')).toBeVisible();

  await page.keyboard.press('ControlOrMeta+z');
  await expect(story).toContainText('1902');
  await expect(story).not.toContainText('Odense');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(story).toContainText('Odense');

  const text = await download(page, 'Download the whole tree');
  expect(text).toContain('2 DATE 2 MAR 1902');
  expect(text).toMatch(/2 SOUR @\w+@\r?\n3 PAGE Page 14/);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
});

for (const { version, type } of [
  { version: '5.5.1', type: 'TYPE married' },
  { version: '7.0', type: 'TYPE MARRIED' },
]) {
  test(`a new name is saved the way version ${version} writes it`, async ({ page }) => {
    await openFile(page, { ...smallFile, text: smallFile.text.replace('5.5.1', version) });
    await page.getByRole('button', { name: /Nora Berg/ }).click();
    await card(page, 'Nora Berg').click();
    await page.getByRole('link', { name: 'Life story' }).click();

    const dialog = page.getByRole('dialog');
    await page.getByRole('button', { name: 'Add a name' }).click();
    await dialog.getByLabel('First names').fill('Nora');
    await dialog.getByLabel('Surname').fill('Dahl');
    await dialog.getByLabel('What kind of name is it?').selectOption('Married name');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('button', { name: 'Edit Nora Dahl' })).toBeVisible();
    await expect(page.getByText('Married name', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add something that happened' }).click();
    await dialog.getByRole('combobox', { name: /^What/ }).selectOption('Name change');
    await dialog.getByLabel('New name').fill('Nora Dahl');
    await dialog.getByLabel('When').fill('1 May 2015');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('button', { name: 'Edit name change' })).toBeVisible();

    const text = await download(page, 'Download the whole tree');
    expect(text).toContain(`1 NAME Nora /Dahl/\n2 ${type}`);
    expect(text).toContain('1 EVEN Nora Dahl\n');
    expect(text).toContain('2 TYPE Name change');
  });
}

test('a copy without private people keeps the shape and drops the details', async ({ page }) => {
  await openFile(page, smallFile);
  await page.getByRole('button', { name: /Nora Berg/ }).click();
  const text = await download(page, 'Download without private people');
  expect(text).not.toContain('Nora');
  expect(text).not.toContain('1988');
  expect(text).toContain('Emil /Berg/');
  expect(text).toContain('1 CHIL @I1@');
});

test('the tree can be sent on where the browser is able to share a file', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async ({ files = [] }: ShareData = {}) => {
      document.title = `${files[0].name}: ${(await files[0].text()).slice(0, 6)}`;
    };
  });
  await openExample(page);
  await page.getByRole('button', { name: /Linden family/ }).click();
  await page.getByRole('button', { name: 'Share the whole tree' }).click();
  await expect(page).toHaveTitle(/Linden family\.ged: 0 HEAD$/);
});
