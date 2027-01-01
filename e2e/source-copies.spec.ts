import { Locator, Page, expect, test } from '@playwright/test';
import { findProblems } from './axe';
import { card, choose, openExample, withoutFilePickers } from './journeys';
import { makeBook, writtenAt } from './pdf';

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

// The page moves over to make room for the details, so this waits until it is there.
const findPaper = async (viewer: Locator) => {
  const paper = viewer.locator('app-copy-page');
  await expect(viewer.getByRole('complementary')).toBeVisible();
  await paper.evaluate(async ({ parentElement }) => {
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    await nextFrame();
    await nextFrame();
    await Promise.all(parentElement?.getAnimations().map(({ finished }) => finished) ?? []);
  });
  const box = await paper.boundingBox();
  if (!box) throw new Error('The page is not shown');
  return box;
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
  const paper = await findPaper(viewer);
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
  await expect(highlight).toHaveAttribute('style', /left: 31%/);
  await page.keyboard.press('Shift+ArrowDown');
  await expect(highlight).toHaveAttribute('style', /left: 31%.*height: 11%/);
  const pageField = viewer.getByRole('spinbutton', { name: 'Page' });
  await page.keyboard.press('PageDown');
  await expect(pageField).toHaveValue('2');
  await page.keyboard.press('PageUp');
  await expect(pageField).toHaveValue('1');
  await highlight.focus();
  await page.keyboard.press('Delete');
  await expect(highlight).toHaveCount(0);
  await page.keyboard.press('PageDown');
  await expect(pageField).toHaveValue('2');
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
});

test('an underline finds its place under the writing, is corrected, and an arrow points', async ({
  page,
}) => {
  await openExample(page);
  await openPerson(page);
  const note = await openSource(page);
  await choose(page, 'Keep a copy', book);
  await note.getByRole('button', { name: 'Look at Register' }).click();
  const viewer = page.getByRole('dialog', { name: 'Register' });
  await expect(viewer.locator('canvas')).toBeVisible();
  await viewer.getByRole('button', { name: 'Highlight details' }).click();
  const paper = await findPaper(viewer);
  const drag = async (...points: readonly (readonly [number, number])[]) => {
    for (const [index, [x, y]] of points.entries()) {
      await page.mouse.move(paper.x + paper.width * x, paper.y + paper.height * y, { steps: 3 });
      if (index === 0) await page.mouse.down();
    }
    await page.mouse.up();
  };
  const middleOf = async (name: string) => {
    const box = await viewer.getByRole('button', { name, exact: true }).boundingBox();
    if (!box) throw new Error(`${name} is not shown`);
    return [
      (box.x + box.width / 2 - paper.x) / paper.width,
      (box.y + box.height / 2 - paper.y) / paper.height,
    ] as const;
  };

  const underline = viewer.getByRole('button', { name: 'Underline' });
  await underline.click();
  await page.mouse.move(paper.x + paper.width * 0.2, paper.y + paper.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(paper.x + paper.width * 0.6, paper.y + paper.height * 0.5, { steps: 3 });
  await expect(viewer.locator('svg[app-drawn-line]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(underline).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.up();
  await underline.click();
  await expect(viewer.locator('svg[app-drawn-line]')).toHaveCount(0);
  await drag([0.13, 0.18], [0.3, 0.172], [0.45, 0.182], [0.6, 0.174]);
  await expect(viewer.getByRole('button', { name: 'Highlight 1', exact: true })).toBeFocused();
  for (const point of [1, 2, 3]) {
    const [, y] = await middleOf(`Point ${point} of highlight 1`);
    expect(Math.abs(y - writtenAt)).toBeLessThan(0.006);
  }

  const line = viewer.locator('svg[app-drawn-line]');
  await expect(line).toHaveAttribute('style', /mask: url\("blob:/);
  const height = viewer.getByRole('slider', { name: 'Height' });
  await height.press('PageDown');
  await expect(viewer.getByRole('spinbutton', { name: 'Page' })).toHaveValue('1');
  await height.press('Home');
  const [, before] = await middleOf('Point 1 of highlight 1');
  await height.press('End');
  await expect.poll(async () => (await middleOf('Point 1 of highlight 1'))[1]).toBeLessThan(before);
  await viewer.getByRole('button', { name: 'Fit to the writing' }).click();
  await expect(height).toHaveValue('0');
  for (const point of [1, 2, 3]) {
    const [, fitted] = await middleOf(`Point ${point} of highlight 1`);
    expect(Math.abs(fitted - writtenAt)).toBeLessThan(0.008);
  }

  const [x, y] = await middleOf('Point 2 of highlight 1');
  await drag([x, y], [x, y + 0.03]);
  await expect
    .poll(async () => (await middleOf('Point 2 of highlight 1'))[1])
    .toBeCloseTo(y + 0.03, 2);

  await viewer.getByRole('slider', { name: 'Transparency' }).fill('100');
  await expect(line).toHaveCSS('opacity', '0');

  await viewer.getByRole('button', { name: 'Arrow' }).click();
  await drag([0.7, 0.4], [0.5, 0.25]);
  const arrow = viewer.getByRole('button', { name: 'Highlight 2', exact: true });
  await expect(arrow).toBeFocused();
  await expect(line.first()).toHaveCSS('opacity', '1');
  const tip = await middleOf('Point 2 of highlight 2');
  expect(tip[0]).toBeCloseTo(0.5, 2);
  expect(tip[1]).toBeCloseTo(0.25, 2);
  await page.keyboard.press('Shift+ArrowUp');
  await expect.poll(async () => (await middleOf('Point 2 of highlight 2'))[1]).toBeCloseTo(0.24, 2);
  expect(await findProblems(page)).toEqual([]);
  await arrow.press('Delete');
  await expect(arrow).toHaveCount(0);
});

test('a highlighter covers the writing, and keeps its thickness when it is moved', async ({
  page,
}) => {
  await openExample(page);
  await openPerson(page);
  const note = await openSource(page);
  await choose(page, 'Keep a copy', book);
  await note.getByRole('button', { name: 'Look at Register' }).click();
  const viewer = page.getByRole('dialog', { name: 'Register' });
  await expect(viewer.locator('canvas')).toBeVisible();
  await viewer.getByRole('button', { name: 'Highlight details' }).click();
  const paper = await findPaper(viewer);
  await viewer.getByRole('button', { name: 'Highlighter' }).click();
  for (const [index, [x, y]] of [
    [0.13, 0.166],
    [0.35, 0.172],
    [0.6, 0.165],
  ].entries()) {
    await page.mouse.move(paper.x + paper.width * x, paper.y + paper.height * y, { steps: 3 });
    if (index === 0) await page.mouse.down();
  }
  await page.mouse.up();
  const stroke = viewer.getByRole('button', { name: 'Highlight 1', exact: true });
  await expect(stroke).toBeFocused();
  const dot = await viewer
    .getByRole('button', { name: 'Point 1 of highlight 1', exact: true })
    .boundingBox();
  const middle = ((dot?.y ?? 0) + (dot?.height ?? 0) / 2 - paper.y) / paper.height;
  expect(middle).toBeLessThan(writtenAt);
  expect(middle).toBeGreaterThan(writtenAt - 0.015);

  const thickness = viewer.getByRole('slider', { name: 'Thickness' });
  const fitted = Number(await thickness.inputValue());
  await thickness.press('End');
  await expect(thickness).toHaveValue('60');
  await viewer.getByRole('slider', { name: 'Height' }).press('ArrowUp');
  await expect(thickness).toHaveValue('60');
  expect(await findProblems(page)).toEqual([]);
  await viewer.getByRole('button', { name: 'Fit to the writing' }).click();
  await expect.poll(async () => Number(await thickness.inputValue())).toBeCloseTo(fitted, -1);

  await viewer.getByRole('button', { name: 'Close' }).click();
  await note.getByRole('button', { name: 'Look at Register' }).click();
  await expect(stroke).toBeVisible();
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
