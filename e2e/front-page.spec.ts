import { Page, expect, test } from '@playwright/test';
import { card, openExample } from './journeys';

const unnoticeableShift = 0.01;

const measureShift = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        new PerformanceObserver((list) => {
          const shifts = list.getEntries() as (PerformanceEntry & { value: number })[];
          resolve(shifts.reduce((total, { value }) => total + value, 0));
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => resolve(0), 500);
      }),
  );

test('the front page is ready before any code runs', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your family tree, kept by you');
  await expect(page.locator('app-fan-preview svg')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start from scratch' })).toHaveAttribute(
    'href',
    '#/start',
  );
  await context.close();
});

test('nothing jumps while the site opens, for new and returning visitors', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await measureShift(page)).toBeLessThan(unnoticeableShift);

  await openExample(page);
  await page.reload();
  await expect(card(page, 'Clara Linden')).toBeVisible();
  await expect(page.locator('app-home')).toHaveCount(0);

  await page.goto('about:blank');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /^Your trees?$/ })).toBeVisible();
  await expect(page.locator('app-fan-preview svg')).toBeVisible();
  expect(await measureShift(page)).toBeLessThan(unnoticeableShift);
  expect(problems).toEqual([]);
});

test('the front page has a plain address, and other pages stay behind the #', async ({ page }) => {
  await page.goto('/#/');
  await expect(page).toHaveURL('/');

  await page.getByRole('link', { name: 'Start from scratch' }).click();
  await expect(page).toHaveURL('/#/start');

  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page).toHaveURL('/');

  await page.goBack();
  await expect(page).toHaveURL('/#/start');

  await openExample(page);
  await expect(page).toHaveURL(/\/#\/tree\//);
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('a slow first visit does not hold up the next page', async ({ page, context }) => {
  const delayMs = 200;
  await context.route('**/*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    await route.continue();
  });
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker.getRegistration());
  await page.getByRole('link', { name: 'Start from scratch' }).click();
  await expect(page.getByRole('heading', { name: 'Start with yourself' })).toBeVisible({
    timeout: delayMs * 8,
  });
});

test('the example is only kept once', async ({ page }) => {
  await openExample(page);
  await openExample(page);
  await page.goto('/#/example');
  await expect(card(page, 'Clara Linden')).toBeVisible();
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Your tree', exact: true })).toBeVisible();
});

test('the film is only fetched when someone wants to see it', async ({ page, browserName }) => {
  const films: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.mp4')) films.push(new URL(request.url()).pathname);
  });

  await page.goto('/');
  const play = page.getByRole('button', { name: 'Play the film' });
  await play.scrollIntoViewIfNeeded();
  expect(films).toEqual([]);

  await play.click();
  const film = page.locator('video');
  await expect(film).toBeVisible();
  await expect(film).toHaveAttribute('src', /^blob:/);
  expect(films).toEqual(['/film/1/en.mp4']);

  // On Linux, WebKit has another player than Safari, and it stalls at random before it knows the
  // length, also on a page with nothing but the film.
  if (browserName === 'webkit' && process.platform === 'linux') return;
  await expect.poll(() => film.evaluate((video: HTMLVideoElement) => video.duration)).toBe(60);
});

test.describe('when the network fails', () => {
  test.use({ serviceWorkers: 'block' });

  test('a film that does not arrive can be asked for again', async ({ page }) => {
    await page.route('**/*.mp4', (route) => route.abort(), { times: 1 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Play the film' }).click();
    await page.getByRole('button', { name: 'The film did not arrive. Try again' }).click();
    await expect(page.locator('video')).toBeVisible();
  });
});
