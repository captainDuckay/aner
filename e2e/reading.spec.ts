import { expect, test } from '@playwright/test';
import { listPages } from './journeys';

const phone = { width: 360, height: 740 };

test('every page in the sitemap can be read, linked to and followed', async ({ page, request }) => {
  const paths = await listPages(request);
  expect(paths).toContain('/gedcom-viewer/');
  await page.setViewportSize(phone);

  const titles = new Set<string>();
  const links = new Set<string>();
  for (const path of paths) {
    await page.goto(path);
    titles.add(await page.title());
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      new RegExp(`${path}$`),
    );
    await expect(page.locator('meta[name=description]')).toHaveCount(1);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, path).toBe(phone.width);
    const own = await page.locator('a').evaluateAll((all) =>
      (all as HTMLAnchorElement[])
        .filter(({ origin }) => origin === location.origin)
        .map(({ pathname }) => pathname)
        .filter((pathname) => !pathname.endsWith('.pdf')),
    );
    own.forEach((link) => links.add(link));
  }

  expect(titles.size).toBe(paths.length);
  expect([...links].filter((link) => !paths.includes(link))).toEqual([]);
});

test('the guide leads from the front page to every article and every tag', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: 'Guide' }).click();
  await expect(page).toHaveURL('/guide/');

  const listed = await page
    .getByRole('main')
    .getByRole('link')
    .evaluateAll((all) => (all as HTMLAnchorElement[]).map(({ pathname }) => pathname));
  const otherPages = ['/', '/guide/', '/privacy/'];
  const inGuide = (await listPages(request)).filter((path) => !otherPages.includes(path));
  expect(listed.toSorted()).toEqual(inGuide.toSorted());
});

test('a tag leads to articles in several sections, and every article to its tags', async ({
  page,
}) => {
  await page.goto('/keep-a-source-copy/');
  const tags = page.getByRole('list', { name: 'Tags' }).first();
  await tags.getByRole('link', { name: 'Church books' }).click();
  await expect(page).toHaveURL('/guide/church-books/');
  await expect(tags.getByRole('link', { name: 'Church books' })).toHaveAttribute(
    'aria-current',
    'page',
  );

  const entries = page.getByRole('main').getByRole('listitem');
  await expect(entries.filter({ hasText: 'Sources and proof' }).first()).toBeVisible();
  await entries.getByRole('link', { name: 'Free archives' }).click();
  await expect(page).toHaveURL('/free-archives/');
});

test('the menu of the guide shows where you are, and folds away on a phone', async ({ page }) => {
  await page.goto('/highlight-a-source/');
  const menu = page.getByRole('navigation', { name: 'Guide menu' });
  await expect(menu.locator('[aria-current]')).toHaveText('Highlight the line that proves it');
  await menu.getByText('Print and share').click();
  await menu.getByRole('link', { name: 'Print your family tree' }).click();
  await expect(page).toHaveURL('/print-family-tree/');

  await page.setViewportSize(phone);
  await expect(menu.getByText('Get started')).toBeHidden();
  await menu.getByText('Print and share').first().click();
  await menu.getByText('Get started').click();
  await menu.getByRole('link', { name: 'Open a GEDCOM file' }).click();
  await expect(page).toHaveURL('/gedcom-viewer/');
});

test('nothing moves between the pages of the guide', async ({ page }) => {
  const frames = new Map<number, Set<string>>();
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const found = new Set<string>();
    for (const path of ['/guide/', '/guide/sources/', '/gedcom-viewer/', '/cousin-chart/']) {
      await page.goto(path);
      const [logo, main, title] = await Promise.all([
        page.getByRole('link', { name: 'Aner', exact: true }).first().boundingBox(),
        page.getByRole('main').boundingBox(),
        page.getByRole('heading', { level: 1 }).boundingBox(),
      ]);
      found.add(JSON.stringify([logo?.x, logo?.y, main?.x, main?.y, main?.width, title?.y]));
    }
    frames.set(width, found);
  }
  expect([...frames.values()].map(({ size }) => size)).toEqual([1, 1]);
});

test('an article leads to its own headings and to the next article', async ({ page }) => {
  await page.goto('/all-your-sources/');
  await page
    .getByRole('navigation', { name: 'On this page' })
    .getByRole('link', { name: 'Tidy up' })
    .click();
  await expect(page).toHaveURL('/all-your-sources/#tidy-up');
  await expect(page.getByRole('heading', { name: 'Tidy up' })).toBeInViewport();

  await page.getByRole('link', { name: 'Next Free archives' }).click();
  await expect(page).toHaveURL('/free-archives/');
});

test('the old address of the blog leads to the guide', async ({ page }) => {
  await page.goto('/blog/');
  await expect(page).toHaveURL('/guide/');
});

test('every chart to print can be downloaded', async ({ page, request }) => {
  await page.goto('/404.html');
  for (const [language, path, atLeast] of [
    ['en', '/family-tree-template/', 8],
    ['en', '/cousin-chart/', 2],
    ['da', '/family-tree-template/', 4],
    ['da', '/cousin-chart/', 1],
  ] as const) {
    await page.evaluate((chosen) => localStorage.setItem('aner-language', chosen), language);
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    const files = await page
      .locator('.files a')
      .evaluateAll((all) => (all as HTMLAnchorElement[]).map(({ href }) => href));
    expect(files.length).toBeGreaterThanOrEqual(atLeast);
    for (const file of files) {
      expect((await (await request.get(file)).body()).toString('latin1', 0, 5)).toBe('%PDF-');
    }
  }
});

test('the pages to read contain no code but that of the settings', async ({ request }) => {
  const html = await (await request.get('/move-your-tree/')).text();
  expect(html.match(/<script[^>]*>/g)).toEqual(['<script id="settings-script">']);
  expect(html).toMatch(/script-src 'sha256-[^' ]+';/);
});

test('an unknown address says so, and leads back', async ({ page }) => {
  const response = await page.goto('/does/not/exist');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page does not exist');
  await page.getByRole('link', { name: 'Go to the front page' }).click();
  await expect(page.getByRole('button', { name: 'Open a GEDCOM file' })).toBeVisible();
});

test('the cousin chart answers without any code', async ({ page }) => {
  await page.goto('/cousin-chart/');
  const answer = page.getByRole('status').filter({ hasText: 'The other person is' });
  await expect(answer).toContainText('1st cousin once removed');
  await page
    .getByRole('combobox', { name: 'To you, the shared ancestor is a' })
    .selectOption('Great-grandparent');
  await expect(answer.locator('dl:visible')).toHaveCount(1);
  await expect(answer.locator('dl:visible')).toContainText('2nd cousin');
  await expect(answer.locator('dl:visible')).toContainText('3.13%');
});

test('the signature lines finish drawing at the bottom of Why I made Aner', async ({ page }) => {
  await page.goto('/why-i-made-aner/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect
    .poll(() =>
      page
        .locator('.flourish path')
        .evaluateAll((paths) =>
          paths.map((path) => Number.parseFloat(getComputedStyle(path).strokeDashoffset)),
        ),
    )
    .toEqual([0, 0, 0, 0]);
});

for (const { address, name, play, file } of [
  {
    address: '/highlight-a-source/',
    name: 'A recording of the same page being found',
    play: 'Play, 29 seconds',
    file: 'highlight-clip.avif',
  },
  {
    address: '/highlighter-for-old-books/',
    name: 'A recording of the same page being marked',
    play: 'Play, 24 seconds',
    file: 'marks-clip.avif',
  },
]) {
  test(`the recording in ${address} is only fetched when somebody plays it`, async ({ page }) => {
    const clips: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('.avif')) clips.push(new URL(request.url()).pathname);
    });
    await page.goto(address);
    const clip = page.getByRole('img', { name });
    await page.getByText(play).scrollIntoViewIfNeeded();
    await expect(clip).toBeHidden();
    expect(clips).toEqual([]);

    await page.getByText(play).click();
    await expect(clip).toBeVisible();
    await expect.poll(() => clips).toEqual([`/pictures/en/${file}`]);
    await page.getByText('Stop', { exact: true }).click();
    await expect(clip).toBeHidden();
  });
}
