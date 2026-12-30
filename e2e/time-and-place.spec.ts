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

test.describe('while the pictures are on their way', () => {
  // The offline worker would fetch them itself, where the test cannot hold them back.
  test.use({ serviceWorkers: 'block' });

  test('a blurred picture is there at once, and the sharp one takes over', async ({ page }) => {
    let sendPictures = (): void => undefined;
    const isTime = new Promise<void>((resolve) => (sendPictures = resolve));
    await page.route('**/scenes/**', async (route) => {
      await isTime;
      await route.continue();
    });
    await openExample(page);
    await page.goto(page.url().replace(/[^/]+\/[^/]+$/, 'times/I8'));
    const picture = page.locator('app-chapter-picture').first();
    await expect(picture.locator('div')).toHaveCSS('background-image', /^url\("data:image\/webp/);
    await expect(picture.locator('img')).toHaveCount(0);

    sendPictures();
    await expect(picture.locator('img')).toHaveCSS('opacity', '1');
    expect(await picture.locator('img').evaluate(widthOf)).toBeGreaterThan(2000);
  });
});

test('a phone gets the small pictures', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openExample(page);
  const pictures = page.waitForRequest(/scenes/);
  await page.goto(page.url().replace(/[^/]+\/[^/]+$/, 'times/I8'));
  expect((await pictures).url()).toContain('/small.json');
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
  const pictureIsSharp = () =>
    expect
      .poll(() => page.locator('app-chapter-picture img').first().evaluate(widthOf))
      .toBeGreaterThan(1000);
  // The pictures are only kept once all of them have arrived.
  await pictureIsSharp();

  await context.setOffline(true);
  await page.reload();
  await expect(chapter).toBeVisible();
  await expect(source).toBeVisible();
  await pictureIsSharp();
  expect(new Set(requests.map(({ pathname }) => pathname).filter(isPicture))).toEqual(
    new Set(['/scenes/2/large.json']),
  );
  const { origin } = new URL(page.url());
  expect(requests.filter((url) => url.origin !== origin && url.protocol !== 'blob:')).toEqual([]);
});
