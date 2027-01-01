import { Page, expect, test } from '@playwright/test';
import { findProblems } from './axe';
import { card, choose, openExample, withoutFilePickers } from './journeys';
import { makeBook } from './pdf';

const book = {
  name: 'Register.pdf',
  mimeType: 'application/pdf',
  buffer: makeBook(465),
};

const openPerson = async (page: Page, name = 'Clara Linden') => {
  await card(page, name).click();
  await page.getByRole('link', { name: 'Life story' }).click();
};

const openSource = async (page: Page) => {
  const note = page.locator('details[app-source-note]').first();
  await note.locator('summary').click();
  return note;
};

test('a section on page 205 of a book is highlighted, and the book opens there again', async ({
  page,
}) => {
  const requests: URL[] = [];
  page.on('request', (request) => requests.push(new URL(request.url())));
  await withoutFilePickers(page);
  await openExample(page);
  await openPerson(page);
  const note = await openSource(page);
  await choose(page, 'Keep a copy', book);
  await note.getByRole('button', { name: 'Look at Register' }).click();
  const viewer = page.getByRole('dialog', { name: 'Register' });
  const pageField = viewer.getByRole('spinbutton', { name: 'Page' });
  await expect(viewer.getByText('of 465')).toBeVisible();
  await pageField.fill('205');
  await pageField.press('Enter');
  await expect(viewer.locator('canvas')).toBeVisible();

  await viewer.getByRole('button', { name: 'Box' }).click();
  const paper = await viewer.locator('app-copy-page').boundingBox();
  if (!paper) throw new Error('The page is not shown');
  const pointAt = (x: number, y: number) =>
    [paper.x + paper.width * x, paper.y + paper.height * y] as const;
  await page.mouse.move(...pointAt(0.1, 0.1));
  await page.mouse.down();
  await page.mouse.move(...pointAt(0.8, 0.2), { steps: 3 });
  await page.mouse.up();
  const highlight = viewer.getByRole('button', { name: 'Highlight 1' });
  await expect(highlight).toBeFocused();
  await viewer.getByRole('button', { name: 'Close' }).click();
  await expect(note.getByText('Highlighted on page 205')).toBeVisible();

  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save file' }).click();
  const saved = await (await started).path();
  await page.goto('/#/');
  await choose(page, 'Open a GEDCOM file', saved);
  await openPerson(page);
  const again = await openSource(page);
  await again.getByRole('button', { name: 'Look at Register' }).click();
  await expect(pageField).toHaveValue('205');
  await expect(viewer.locator('canvas')).toBeVisible();
  await expect(highlight).toBeInViewport({ ratio: 1 });
  expect((await highlight.boundingBox())?.width).toBeGreaterThan(paper.width * 0.7);
  expect(await findProblems(page)).toEqual([]);

  const { origin } = new URL(page.url());
  expect(requests.filter((url) => url.origin !== origin && url.protocol !== 'blob:')).toEqual([]);
});

test('a highlight is placed, moved and removed with the keyboard', async ({ page }) => {
  await openExample(page);
  await openPerson(page);
  const note = await openSource(page);
  await choose(page, 'Keep a copy', book);
  await note.getByRole('button', { name: 'Look at Register' }).click();
  const viewer = page.getByRole('dialog', { name: 'Register' });
  await expect(viewer.locator('canvas')).toBeVisible();
  await viewer.getByRole('button', { name: 'Circle' }).press('Enter');
  const highlight = viewer.getByRole('button', { name: 'Highlight 1' });
  await expect(highlight).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(highlight).toHaveAttribute('style', /left: 31%.*height: 11%/);
  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageUp');
  await highlight.focus();
  await page.keyboard.press('Delete');
  await expect(highlight).toHaveCount(0);
  await page.keyboard.press('PageDown');
  await expect(viewer.getByRole('spinbutton', { name: 'Page' })).toHaveValue('2');
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
});

test('the same book is kept once for two sources, and a broken file can still be saved', async ({
  page,
}) => {
  await openExample(page);
  await openPerson(page);
  const note = await openSource(page);
  const keep = (name: string, buffer = book.buffer) =>
    choose(page, 'Keep a copy', { ...book, name, buffer });
  await keep('Register.pdf');
  await expect(note.getByRole('link', { name: 'Save a copy of Register' })).toBeVisible();
  await keep('Broken.pdf', Buffer.from('%PDF-1.4'));
  await note.getByRole('button', { name: 'Look at Broken' }).click();
  const viewer = page.getByRole('dialog', { name: 'Broken' });
  await expect(viewer.getByText('This file cannot be shown here')).toBeVisible();
  await expect(viewer.getByRole('link', { name: 'Save a copy of Broken' })).toHaveAttribute(
    'href',
    /^blob:/,
  );
  await viewer.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('link', { name: 'Tree', exact: true }).click();
  await openPerson(page, 'Jonas Linden');
  const other = await openSource(page);
  await keep('The same book.pdf');
  await expect(other.getByRole('link', { name: 'Save a copy of The same book' })).toHaveAttribute(
    'download',
    'Register.pdf',
  );
});
