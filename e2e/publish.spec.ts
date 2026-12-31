import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BrowserContext, Page, expect, test } from '@playwright/test';
import { readZip } from '../src/app/zip/functions';
import { card, choose, openExample, withoutFilePickers } from './journeys';

const siteAddress = 'http://family.example/';
const build = join(import.meta.dirname, '../dist/aner/browser');
const types: Readonly<Record<string, string>> = {
  css: 'text/css',
  html: 'text/html',
  jpg: 'image/jpeg',
  js: 'text/javascript',
  json: 'application/json',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
};
const pixel = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const narrowScreens = [
  [320, 640],
  [780, 360],
  [820, 1100],
] as const;

const openPublishing = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: /people$/ }).click();
  await page.getByRole('link', { name: 'Publish as a website' }).click();
  await expect(page.getByRole('heading', { name: 'Publish as a website' })).toBeVisible();
};

const openPreview = async (page: Page): Promise<Page> => {
  const opened = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Open the preview' }).click();
  return opened;
};

const downloadFile = async (page: Page, name = 'family.zip'): Promise<Map<string, Buffer>> => {
  await page.getByRole('checkbox', { name: 'I have looked at the preview' }).check();
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download the file' }).click();
  const download = await started;
  expect(download.suggestedFilename()).toBe(name);
  const zip = new Blob([await readFile(await download.path())]);
  const files = await Promise.all(
    (await readZip(zip)).map(async (entry) => {
      const content = Buffer.from(await (await entry.read()).arrayBuffer());
      return [entry.name, content] as const;
    }),
  );
  return new Map(files);
};

// Serves the viewer with the file beside it, as the image does. scripts/check-image.ts tries the image.
const readViewerFile = (path: string): Promise<Buffer | undefined> =>
  readFile(join(build, 'viewer', path))
    .catch(() => readFile(join(build, path)))
    .catch(() => undefined);

const host = async (
  context: BrowserContext,
  files: ReadonlyMap<string, Buffer>,
  readOther = readViewerFile,
): Promise<readonly string[]> => {
  const others: string[] = [];
  await context.route(/^https?:/, async (route) => {
    const url = route
      .request()
      .url()
      .replace(/[?#].*/, '');
    if (!url.startsWith(siteAddress)) {
      others.push(url);
      return route.abort();
    }
    const path = url.slice(siteAddress.length).replace(/(^|\/)$/, '$1index.html');
    const body = files.get(path) ?? (await readOther(path));
    return body
      ? route.fulfill({ body, contentType: types[path.split('.').at(-1) ?? ''] })
      : route.fulfill({ status: 404 });
  });
  return others;
};

test('a tree becomes a website without the living, and people can be found by name', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await withoutFilePickers(page);
  await openExample(page);
  await card(page, 'Aksel Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  await choose(page, 'Add photos', { name: 'Aksel.png', mimeType: 'image/png', buffer: pixel });
  await expect(page.getByRole('img', { name: 'Photo of Aksel Linden' }).first()).toBeVisible();

  await openPublishing(page);
  await expect(page.getByText('41 people are shown in full, and 8 are private.')).toBeVisible();
  await expect(page.getByText('Clara has the books')).toBeVisible();

  const preview = await openPreview(page);
  await expect(card(preview, 'Private person').first()).toBeVisible();
  await expect(card(preview, 'Aksel Linden')).toBeVisible();
  await expect(preview.getByText('Clara')).toHaveCount(0);
  const closed = preview.waitForEvent('close');
  const back = preview.getByRole('link', { name: 'Back to Aner' });
  await back.click().catch((error: unknown) => {
    if (!preview.isClosed()) throw error;
  });
  await closed;

  await page.getByRole('checkbox', { name: 'Help people find the family' }).check();
  const files = await downloadFile(page);
  const tree = files.get('tree.json')?.toString() ?? '';
  expect(tree).toContain('Aksel /Linden/');
  expect(tree).not.toContain('Clara');
  expect(tree).not.toContain('Aksel.png');
  expect([...files.keys()]).toContain('photos/1.jpg');
  expect([...files.values()].map(String).join()).not.toMatch(/Clara|Jonas/);
  const aksel = files.get('people/aksel-linden-I4/index.html')?.toString();
  expect(aksel).toContain('<title>Aksel Linden (1930 – 2004), Ribe – ');
  expect(aksel).toContain('src="../../photos/1-small-1.jpg"');

  const context = await browser.newContext({ locale: 'da-DK', serviceWorkers: 'block' });
  const others = await host(context, files);
  const site = await context.newPage();
  const errors: string[] = [];
  site.on('pageerror', ({ message }) => errors.push(message));
  await site.goto(siteAddress);
  await expect(card(site, 'Privat person').first()).toBeVisible();
  await expect(card(site, 'Privat person').getByRole('img')).toHaveCount(0);
  await expect(
    card(site, 'Aksel Linden').getByRole('img', { name: 'Kilde angivet' }),
  ).toBeVisible();
  await expect(site).toHaveTitle(/Linden/);
  await expect(site.getByRole('link', { name: 'Powered by aner.app' })).toBeVisible();
  await expect(site.getByText('Dette er forhåndsvisningen')).toHaveCount(0);
  await card(site, 'Aksel Linden').click();
  await site.getByRole('link', { name: 'Livshistorie' }).click();
  await expect(site.getByRole('heading', { name: 'Aksel Linden', level: 1 })).toBeVisible();
  await expect(site.getByRole('button', { name: 'Billede af Aksel Linden' }).last()).toBeVisible();
  await expect
    .poll(() =>
      site
        .getByRole('img', { name: 'Billede af Aksel Linden' })
        .first()
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(site.getByRole('button', { name: /Rediger|Tilføj|Skriv|Fjern/ })).toHaveCount(0);
  await site.getByRole('link', { name: 'Steder' }).first().click();
  await expect(site.getByRole('button', { name: /Varde/ }).first()).toBeVisible();
  const name = site.getByRole('button', { name: /Opdateret/ });
  for (const [width, height] of narrowScreens) {
    await site.setViewportSize({ width, height });
    expect(await name.evaluate((button) => button.scrollWidth - button.clientWidth)).toBe(0);
  }
  await name.click();
  await site.getByRole('link', { name: 'Kilder' }).click();
  await expect(site.getByText('Træet bygger på')).toBeVisible();
  await expect(site.getByText('Ret et navn her')).toHaveCount(0);
  await name.click();
  await site.getByRole('link', { name: 'Seneste tilføjelser' }).click();
  await expect(site.getByRole('listitem').filter({ hasText: 'Aksel Linden' })).toContainText(
    'Tilføjet: 1 billede',
  );
  await expect(site.getByText('Nyt', { exact: true })).toHaveCount(0);
  await site.goto(`${siteAddress}people/aksel-linden-I4/`);
  await site.getByRole('link', { name: 'See in the family tree' }).click();
  await expect(site.getByRole('heading', { name: 'Aksel Linden', level: 1 })).toBeVisible();

  const publishedAgain = { ...JSON.parse(tree), publishedAt: Date.now() };
  files.set('tree.json', Buffer.from(JSON.stringify(publishedAgain)));
  await site.goto(siteAddress);
  await expect(name).toContainText('Nyt');
  await name.click();
  await site.getByRole('link', { name: 'Seneste tilføjelser' }).click();
  await expect(site.getByRole('heading', { level: 2 })).toContainText('Nyt');
  await expect(name).not.toContainText('Nyt');
  expect(others).toEqual([]);
  expect(errors).toEqual([]);
  await context.close();
});

test('copies of sources are only published when they are chosen', async ({ page }) => {
  await openExample(page);
  await card(page, 'Aksel Linden').click();
  await page.getByRole('link', { name: 'Life story' }).click();
  const note = page.locator('details', { hasText: 'Parish register' }).first();
  await note.locator('summary').click();
  await choose(page, 'Keep a copy', { name: 'Page.png', mimeType: 'image/png', buffer: pixel });
  await expect(note.getByRole('button', { name: 'Look at Page' })).toBeVisible();

  await openPublishing(page);
  const copies = page.getByRole('checkbox', { name: 'Copies of sources' });
  await expect(copies).not.toBeChecked();
  expect([...(await downloadFile(page)).keys()]).toEqual(['tree.json']);
  await copies.check();
  await expect(
    page.getByRole('checkbox', { name: 'I have looked at the preview' }),
  ).not.toBeChecked();
  const files = await downloadFile(page);
  expect([...files.keys()]).toContain('photos/1.jpg');
  expect(JSON.parse(String(files.get('tree.json')))).toMatchObject({ photos: ['photos/1.jpg'] });
});

test('someone is only shown after a warning, and can be made private again', async ({ page }) => {
  await openExample(page);
  await openPublishing(page);
  await page.getByRole('button', { name: 'Show anyway: Clara Linden' }).click();
  const warning = page.getByRole('dialog', { name: 'Show Clara Linden to everyone?' });
  await expect(warning.getByText('ask them first')).toBeVisible();
  await warning.getByRole('button', { name: 'Show everything' }).click();
  await expect(page.getByText('42 people are shown in full, and 7 are private.')).toBeVisible();

  await page.getByRole('checkbox', { name: 'I have looked at the preview' }).check();
  await page.getByRole('button', { name: 'Make private again' }).click();
  await expect(page.getByText('41 people are shown in full, and 8 are private.')).toBeVisible();
  await expect(
    page.getByRole('checkbox', { name: 'I have looked at the preview' }),
  ).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Download the file' })).toBeDisabled();
});

test('search engines are kept out unless the owner lets them in', async ({ page }) => {
  await openExample(page);
  await openPublishing(page);
  await expect(
    page.getByRole('checkbox', { name: 'Help people find the family' }),
  ).not.toBeChecked();
  const files = await downloadFile(page);
  expect([...files.keys()]).toEqual(['tree.json']);
  expect(JSON.parse(String(files.get('tree.json')))).toMatchObject({ allowsSearch: false });
});

test('a finished website needs nothing but the files in it', async ({ page, browser }) => {
  await openExample(page);
  await openPublishing(page);
  await page.getByRole('checkbox', { name: 'Help people find the family' }).check();
  await expect(page.getByRole('textbox', { name: 'Address of the website' })).toBeDisabled();
  await page.getByRole('radio', { name: 'On Cloudflare' }).check();
  const address = page.getByRole('textbox', { name: 'Address of the website' });
  await address.fill('the family');
  await page.getByRole('checkbox', { name: 'I have looked at the preview' }).check();
  await expect(page.getByText('This is not an address')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download the file' })).toBeDisabled();
  await address.fill('family.example');
  const files = await downloadFile(page, 'website.zip');
  const texts = [...files].filter(([path]) => /\.(html|xml|txt)$|^_/.test(path)).map(String);
  expect(texts.join()).not.toContain('address.invalid');
  expect(String(files.get('sitemap.xml'))).toContain(
    '<loc>https://family.example/people/aksel-linden-I4/</loc>',
  );
  expect(String(files.get('_headers'))).not.toContain('noindex');

  const context = await browser.newContext({ locale: 'en-GB', serviceWorkers: 'block' });
  const missing: string[] = [];
  const others = await host(context, files, async (path) => {
    missing.push(path);
    return undefined;
  });
  const site = await context.newPage();
  const errors: string[] = [];
  site.on('pageerror', ({ message }) => errors.push(message));
  await site.goto(siteAddress);
  await expect(card(site, 'Aksel Linden')).toBeVisible();
  await site.getByRole('link', { name: 'Places' }).first().click();
  await expect(site.getByRole('button', { name: /Varde/ }).first()).toBeVisible();
  await site.goto(`${siteAddress}people/`);
  await site.getByRole('link', { name: 'Aksel Linden' }).click();
  await expect(site).toHaveURL(`${siteAddress}people/aksel-linden-I4/`);
  await site.getByRole('link', { name: 'Christen Linden' }).click();
  await site.getByRole('link', { name: 'See in the family tree' }).click();
  await expect(site.getByRole('heading', { name: 'Christen Linden', level: 1 })).toBeVisible();
  expect(missing).toEqual([]);
  expect(others).toEqual([]);
  expect(errors).toEqual([]);
  await context.close();
});

test('a preview in the same tab leads back to the same choices', async ({ page }) => {
  await openExample(page);
  await openPublishing(page);
  await page.getByRole('checkbox', { name: 'Notes' }).uncheck();
  await page.getByRole('textbox', { name: 'Name of the website' }).fill('Our family');
  const publishPage = page.url();
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const preview = await caches.match('viewer/preview.json');
        return (await preview?.json())?.form.title;
      }),
    )
    .toBe('Our family');
  await page.goto('/viewer/');
  await expect(page).toHaveTitle(/Our family/);
  await page.getByRole('link', { name: 'Back to Aner' }).click();
  await expect(page).toHaveURL(publishPage);
  await expect(page.getByRole('checkbox', { name: 'Notes' })).not.toBeChecked();
  await expect(page.getByRole('textbox', { name: 'Name of the website' })).toHaveValue(
    'Our family',
  );
});

test('nothing on the page moves when a choice is changed', async ({ page }) => {
  await openExample(page);
  for (const name of ['Clara Linden', 'Aksel Linden']) {
    await card(page, name).click();
    await page.getByRole('link', { name: 'Life story' }).click();
    await choose(page, 'Add photos', { name: `${name}.png`, mimeType: 'image/png', buffer: pixel });
    await expect(page.getByRole('img', { name: `Photo of ${name}` }).first()).toBeVisible();
    await page.getByRole('link', { name: 'Tree', exact: true }).first().click();
  }
  await openPublishing(page);
  const approval = page.getByRole('checkbox', { name: 'I have looked at the preview' });
  await expect(approval).toBeEnabled();
  await page.getByRole('button', { name: 'Download the file' }).scrollIntoViewIfNeeded();

  for (const name of ['Notes', 'Latest additions', 'Photos', 'Help people find the family']) {
    for (const isOn of [false, true]) {
      await approval.check();
      await expect(page.getByRole('button', { name: 'Download the file' })).toBeEnabled();
      const places = page.evaluate(async () => {
        const seen = new Set<string>();
        const start = performance.now();
        while (performance.now() - start < 250) {
          const parts = document.querySelectorAll('app-publish-page :is(h1, h2, label, .button)');
          const tops = [...parts].map((part) => Math.round(part.getBoundingClientRect().top));
          seen.add(tops.join());
          await new Promise(requestAnimationFrame);
        }
        return [...seen];
      });
      await page.getByRole('checkbox', { name }).evaluate((box: HTMLInputElement) => box.click());
      expect.soft(await places, `${name} ${isOn}`).toHaveLength(1);
      await expect(approval).not.toBeChecked();
    }
  }
});
