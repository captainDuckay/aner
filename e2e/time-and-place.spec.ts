import { expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

const widthOf = (picture: Element): number => (picture as HTMLImageElement).naturalWidth;
const isPicture = (path: string): boolean => /scenes|\.(avif|jpg|png|webp)$/.test(path);

test('a life is told through its places, from the page about a person', async ({ page }) => {
  await openExample(page);
  await page.getByRole('combobox', { name: 'Find a person' }).fill('Christen Linden 1898');
  await page.keyboard.press('Enter');
  await page.getByRole('link', { name: 'Life story' }).click();
  await page.getByRole('link', { name: /What was it like back then/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Christen Linden' })).toBeVisible();

  const varde = page.locator('section').filter({ hasText: '1898–1921' });
  await expect(varde.getByRole('heading', { name: 'Varde', exact: true })).toBeVisible();
  await expect(varde).toContainText('In 1901, 4,611 people lived in Varde.');
  await expect(varde).toContainText('24 years before Christen was born');
  await expect(varde.getByRole('listitem').filter({ hasText: 'Crafts' })).toContainText('38%');
  await expect(
    varde.getByRole('listitem').filter({ hasText: 'Denmark stayed out of it' }),
  ).toContainText('Christen was about 16');

  const links = await varde
    .getByRole('link')
    .evaluateAll((all) =>
      all.map((link) => link.getAttribute('href') ?? '').filter((url) => url.startsWith('http')),
    );
  expect(links.length).toBeGreaterThan(5);
  expect(links.filter((url) => /Christen|Linden/.test(decodeURIComponent(url)))).toEqual([]);

  await expect(page.getByRole('heading', { name: 'Ribe', exact: true })).toBeVisible();

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page
    .locator('app-time-and-place')
    .evaluate((view) => view.scrollWidth - view.clientWidth);
  expect(overflow).toBe(0);

  await page.getByRole('link', { name: 'How it works, and where it comes from' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'What was it like back then?' }),
  ).toBeVisible();
});

test('one chapter is read at a time, and the page snaps from one to the next', async ({
  page,
  browserName,
}) => {
  await openExample(page);
  await page.goto(page.url().replace(/[^/]+\/[^/]+$/, 'times/I8'));
  const view = page.locator('app-time-and-place');
  const varde = page.locator('section').filter({ hasText: '1898–1921' });
  const ribe = page.locator('section').filter({ hasText: '1921–1969' });
  const isGrey = (chapter: typeof ribe): Promise<boolean> =>
    chapter.evaluate(
      (section) =>
        getComputedStyle(section).color !==
        getComputedStyle(section.parentElement ?? section).color,
    );
  const pictureBehind = (chapter: typeof ribe): Promise<number> =>
    chapter.locator('img').evaluate((picture) => Number(getComputedStyle(picture).opacity));
  const distanceTo = (chapter: typeof ribe): Promise<number> =>
    chapter.evaluate((section) => {
      const scroller = section.closest('app-time-and-place');
      return section.getBoundingClientRect().top - (scroller?.getBoundingClientRect().top ?? 0);
    });
  const rest = async (): Promise<number> => {
    const before = await distanceTo(ribe);
    await page.waitForTimeout(150);
    const after = await distanceTo(ribe);
    return before === after ? after : rest();
  };

  await expect.poll(() => isGrey(ribe)).toBe(true);
  expect(await isGrey(varde)).toBe(false);
  await expect.poll(() => pictureBehind(varde)).toBeCloseTo(0.46);
  await expect.poll(() => pictureBehind(ribe)).toBe(0);

  const { height = 0 } = (await view.boundingBox()) ?? {};
  await view.hover();
  await page.mouse.wheel(0, 200);
  await expect.poll(() => view.evaluate(({ scrollTop }) => scrollTop)).toBe(200);

  if (browserName === 'webkit' && process.platform !== 'darwin') {
    await page.mouse.wheel(0, await distanceTo(ribe));
    await expect.poll(() => isGrey(ribe)).toBe(false);
    expect(await isGrey(varde)).toBe(true);
    return;
  }

  await page.mouse.wheel(0, (await distanceTo(ribe)) - height * 0.65);
  await expect.poll(() => distanceTo(ribe)).toBeLessThan(height);
  expect(await rest()).toBeGreaterThan(height * 0.6);
  expect(await isGrey(ribe)).toBe(true);

  await page.mouse.wheel(0, (await distanceTo(ribe)) - height / 4);
  await expect.poll(() => distanceTo(ribe)).toBeCloseTo(0, 0);
  await expect.poll(() => isGrey(ribe)).toBe(false);
  expect(await isGrey(varde)).toBe(true);
  await expect.poll(() => pictureBehind(ribe)).toBeCloseTo(0.46);
  await expect.poll(() => pictureBehind(varde)).toBe(0);

  await page.mouse.wheel(0, -height * 0.6);
  await expect.poll(() => distanceTo(ribe)).toBeGreaterThan(height / 2);
  await expect.poll(() => isGrey(varde)).toBe(false);
  const end = await rest();
  expect(end).toBeLessThan(height);
  await page.mouse.wheel(0, -60);
  await expect.poll(() => distanceTo(ribe)).toBeGreaterThan(end);
  expect(await rest()).toBeCloseTo(end + 60, -1);

  await ribe.getByRole('link').first().focus();
  for (const _ of [1, 2, 3, 4]) {
    await page.keyboard.press('PageDown');
    await rest();
  }
  await expect(page.getByRole('link', { name: 'How it works' })).toBeInViewport();
});

test('the story of the places asks nobody else, and works without a connection', async ({
  page,
  context,
}) => {
  await openExample(page);
  const requests: URL[] = [];
  context.on('request', (request) => requests.push(new URL(request.url())));
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(card(page, 'Clara Linden')).toBeVisible();
  await page.goto(page.url().replace(/[^/]+\/[^/]+$/, 'times/start'));
  const chapter = page.getByRole('heading', { name: 'Copenhagen', exact: true });
  await expect(chapter).toBeVisible();
  const source = page.getByText(/^The picture: /).first();
  await expect(source).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(chapter).toBeVisible();
  await expect(source).toBeVisible();
  await expect
    .poll(() => page.locator('app-chapter-picture img').first().evaluate(widthOf))
    .toBeGreaterThan(1000);
  expect(new Set(requests.map(({ pathname }) => pathname).filter(isPicture))).toEqual(
    new Set(['/scenes/1/pictures.json']),
  );
  const { origin } = new URL(page.url());
  expect(requests.filter((url) => url.origin !== origin && url.protocol !== 'blob:')).toEqual([]);
});
